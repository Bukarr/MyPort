import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import 'dotenv/config';

interface StoredDesignItem {
  id: string;
  title: string;
  description: string;
  categoryLabel: string;
  format: string;
  imageUrl: string;
  imageAlt: string;
  width?: number;
  height?: number;
  byteSize?: number;
  createdAt: string;
  updatedAt: string;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_ROOT = path.resolve(process.cwd(), 'data', 'design-uploads');
const IMAGES_DIR = path.join(DATA_ROOT, 'images');
const METADATA_PATH = path.join(DATA_ROOT, 'designs.json');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;
const SAFE_ASSET_PATTERN = /^[a-zA-Z0-9_-]+\.(webp|png|jpg)$/;

let writeQueue: Promise<void> = Promise.resolve();

function serializeWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function ensureStorageReady(): Promise<void> {
  await fsp.mkdir(IMAGES_DIR, { recursive: true });
  try {
    await fsp.access(METADATA_PATH);
  } catch {
    await fsp.writeFile(METADATA_PATH, '[]\n', 'utf8');
  }
}

async function readStoredDesigns(): Promise<StoredDesignItem[]> {
  await ensureStorageReady();
  try {
    const raw = await fsp.readFile(METADATA_PATH, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredDesignItem[]) : [];
  } catch {
    return [];
  }
}

async function writeStoredDesigns(items: StoredDesignItem[]): Promise<void> {
  await ensureStorageReady();
  const tempPath = `${METADATA_PATH}.${crypto.randomUUID()}.tmp`;
  await fsp.writeFile(tempPath, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
  await fsp.rename(tempPath, METADATA_PATH);
}

function validateMagicBytes(
  buffer: Buffer,
  declaredExt: 'webp' | 'png' | 'jpg'
): boolean {
  if (buffer.length < 12) return false;

  if (declaredExt === 'webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  if (declaredExt === 'png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  // JPEG
  return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

function parseImageDataUrl(
  dataUrl: string
): { buffer: Buffer; ext: 'webp' | 'png' | 'jpg'; mimeType: string } | null {
  const match = /^data:(image\/(webp|png|jpeg|jpg));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;

  const subtype = match[2];
  const ext: 'webp' | 'png' | 'jpg' =
    subtype === 'webp' ? 'webp' : subtype === 'png' ? 'png' : 'jpg';
  const mimeType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;

  const buffer = Buffer.from(match[3], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return null;
  }

  if (!validateMagicBytes(buffer, ext)) {
    return null;
  }

  return { buffer, ext, mimeType };
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function parseOptionalDimension(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return rounded > 0 && rounded <= 10000 ? rounded : undefined;
}

async function removeManagedImageByUrl(imageUrl: string): Promise<void> {
  const prefix = '/api/designs/assets/';
  if (!imageUrl.startsWith(prefix)) return;
  const filename = path.basename(imageUrl.slice(prefix.length));
  if (!SAFE_ASSET_PATTERN.test(filename)) return;
  const target = path.resolve(IMAGES_DIR, filename);
  if (!target.startsWith(`${IMAGES_DIR}${path.sep}`)) return;
  try {
    await fsp.unlink(target);
  } catch {
    // Ignore missing image file on cleanup
  }
}

async function startServer() {
  await ensureStorageReady();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/designs', async (_req: Request, res: Response) => {
    try {
      const items = await readStoredDesigns();
      res.setHeader('Cache-Control', 'no-store');
      res.json({ items });
    } catch {
      res.status(500).json({ error: 'Unable to load graphic design projects.' });
    }
  });

  app.get('/api/designs/assets/:filename', (req: Request, res: Response) => {
    const rawFilename = String(req.params.filename || '');
    if (!SAFE_ASSET_PATTERN.test(rawFilename)) {
      res.status(400).json({ error: 'Invalid asset filename.' });
      return;
    }

    const filePath = path.resolve(IMAGES_DIR, rawFilename);
    if (!filePath.startsWith(`${IMAGES_DIR}${path.sep}`) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Image asset not found.' });
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(filePath);
  });

  app.post('/api/designs', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 120);
    const description = sanitizeText(body.description, 400);
    const categoryLabel = sanitizeText(body.categoryLabel, 48) || 'Graphic Design';
    const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';

    if (title.length < 2) {
      res.status(400).json({ error: 'Project title must be at least 2 characters.' });
      return;
    }
    if (description.length < 4) {
      res
        .status(400)
        .json({ error: 'Project description must be at least 4 characters.' });
      return;
    }

    const parsedImage = parseImageDataUrl(imageDataUrl);
    if (!parsedImage) {
      res.status(400).json({
        error:
          'Please provide a valid PNG, JPEG, or WebP image under 5 MB.',
      });
      return;
    }

    try {
      const id = `design-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
      const filename = `${id}.${parsedImage.ext}`;
      const imagePath = path.resolve(IMAGES_DIR, filename);
      await fsp.writeFile(imagePath, parsedImage.buffer);

      const width = parseOptionalDimension(body.width);
      const height = parseOptionalDimension(body.height);
      const byteSize = parsedImage.buffer.length;
      const now = new Date().toISOString();
      const format =
        sanitizeText(body.format, 48) ||
        `${parsedImage.ext.toUpperCase()}${
          width && height ? ` · ${width}×${height}` : ''
        }`;

      const item: StoredDesignItem = {
        id,
        title,
        description,
        categoryLabel,
        format,
        imageUrl: `/api/designs/assets/${filename}`,
        imageAlt: `${title} — ${categoryLabel}`,
        width,
        height,
        byteSize,
        createdAt: now,
        updatedAt: now,
      };

      await serializeWrite(async () => {
        const items = await readStoredDesigns();
        items.push(item);
        await writeStoredDesigns(items);
      });

      res.status(201).json({ item });
    } catch {
      res.status(500).json({ error: 'Failed to save graphic design project.' });
    }
  });

  app.put('/api/designs/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!SAFE_ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'Invalid project identifier.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 120);
    const description = sanitizeText(body.description, 400);
    const categoryLabel = sanitizeText(body.categoryLabel, 48) || 'Graphic Design';
    const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';

    if (title.length < 2) {
      res.status(400).json({ error: 'Project title must be at least 2 characters.' });
      return;
    }
    if (description.length < 4) {
      res
        .status(400)
        .json({ error: 'Project description must be at least 4 characters.' });
      return;
    }

    let replacementImage:
      | { buffer: Buffer; ext: 'webp' | 'png' | 'jpg'; mimeType: string }
      | null = null;
    if (imageDataUrl.length > 0) {
      replacementImage = parseImageDataUrl(imageDataUrl);
      if (!replacementImage) {
        res.status(400).json({
          error:
            'Replacement image must be a valid PNG, JPEG, or WebP file under 5 MB.',
        });
        return;
      }
    }

    try {
      let updatedItem: StoredDesignItem | null = null;
      let previousImageToDelete: string | null = null;

      await serializeWrite(async () => {
        const items = await readStoredDesigns();
        const index = items.findIndex((entry) => entry.id === id);
        if (index === -1) return;

        const existing = items[index];
        let nextImageUrl = existing.imageUrl;
        let nextFormat = existing.format;
        let nextWidth = existing.width;
        let nextHeight = existing.height;
        let nextByteSize = existing.byteSize;

        if (replacementImage) {
          const filename = `${id}-${crypto.randomBytes(4).toString('hex')}.${replacementImage.ext}`;
          const targetPath = path.resolve(IMAGES_DIR, filename);
          await fsp.writeFile(targetPath, replacementImage.buffer);

          previousImageToDelete = existing.imageUrl;
          nextImageUrl = `/api/designs/assets/${filename}`;
          nextWidth = parseOptionalDimension(body.width) ?? existing.width;
          nextHeight = parseOptionalDimension(body.height) ?? existing.height;
          nextByteSize = replacementImage.buffer.length;
          nextFormat =
            sanitizeText(body.format, 48) ||
            `${replacementImage.ext.toUpperCase()}${
              nextWidth && nextHeight ? ` · ${nextWidth}×${nextHeight}` : ''
            }`;
        } else if (typeof body.format === 'string' && body.format.trim()) {
          nextFormat = sanitizeText(body.format, 48);
        }

        updatedItem = {
          ...existing,
          title,
          description,
          categoryLabel,
          format: nextFormat,
          imageUrl: nextImageUrl,
          imageAlt: `${title} — ${categoryLabel}`,
          width: nextWidth,
          height: nextHeight,
          byteSize: nextByteSize,
          updatedAt: new Date().toISOString(),
        };

        items[index] = updatedItem;
        await writeStoredDesigns(items);
      });

      if (!updatedItem) {
        res.status(404).json({ error: 'Graphic design project not found.' });
        return;
      }

      if (previousImageToDelete) {
        await removeManagedImageByUrl(previousImageToDelete);
      }

      res.json({ item: updatedItem });
    } catch {
      res.status(500).json({ error: 'Failed to update graphic design project.' });
    }
  });

  app.delete('/api/designs/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!SAFE_ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'Invalid project identifier.' });
      return;
    }

    try {
      let deletedItem: StoredDesignItem | null = null;

      await serializeWrite(async () => {
        const items = await readStoredDesigns();
        const index = items.findIndex((entry) => entry.id === id);
        if (index === -1) return;

        deletedItem = items[index];
        items.splice(index, 1);
        await writeStoredDesigns(items);
      });

      if (!deletedItem) {
        res.status(404).json({ error: 'Graphic design project not found.' });
        return;
      }

      await removeManagedImageByUrl((deletedItem as StoredDesignItem).imageUrl);
      res.json({ deletedId: id });
    } catch {
      res.status(500).json({ error: 'Failed to delete graphic design project.' });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isDevMode =
    process.env.npm_lifecycle_event === 'dev' ||
    process.env.NODE_ENV === 'development' ||
    !fs.existsSync(path.join(DIST_DIR, 'index.html'));

  if (isDevMode) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
