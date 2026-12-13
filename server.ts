import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import 'dotenv/config';
import {
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  hashAdminPassword,
  isTrustedMutationOrigin,
  parseCookies,
  SESSION_TTL_MS,
  type StoredAdminCredential,
  verifyEnvAdminPassword,
  verifySessionToken,
  verifyStoredAdminPassword,
} from './server/cmsAuth.ts';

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

interface StoredCertificateItem {
  id: string;
  title: string;
  issuer: string;
  issueDate: string;
  kind: string;
  detail: string;
  imageUrl: string;
  imageAlt: string;
  format: string;
  credentialUrl?: string;
  width?: number;
  height?: number;
  byteSize?: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredTechProjectImage {
  id: string;
  imageUrl: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
  byteSize?: number;
  format?: string;
  isPrimary: boolean;
}

interface StoredTechProjectItem {
  id: string;
  slug: string;
  index: string;
  title: string;
  tagline: string;
  categoryLabel: string;
  role: string;
  overview: string;
  architectureNote: string;
  technologies: string[];
  highlights: string[];
  diagramVariant:
    | 'systems-blueprint'
    | 'typography-grid'
    | 'curriculum-architecture';
  images: StoredTechProjectImage[];
  liveUrl?: string;
  repoUrl?: string;
  createdAt: string;
  updatedAt: string;
}

const PORT = Number(process.env.PORT) || 3000;
const CMS_ROOT = path.resolve(process.cwd(), 'data', 'cms');
const CMS_IMAGES_DIR = path.join(CMS_ROOT, 'images');
const LEGACY_DESIGNS_DIR = path.resolve(process.cwd(), 'data', 'design-uploads');
const LEGACY_IMAGES_DIR = path.join(LEGACY_DESIGNS_DIR, 'images');

const DESIGNS_PATH = path.join(CMS_ROOT, 'designs.json');
const CERTIFICATES_PATH = path.join(CMS_ROOT, 'certificates.json');
const PROJECTS_PATH = path.join(CMS_ROOT, 'projects.json');
const ADMIN_CRED_PATH = path.join(CMS_ROOT, 'admin.json');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;
const SAFE_ASSET_PATTERN = /^[a-zA-Z0-9_-]+\.(webp|png|jpg)$/;
const ADMIN_EMAIL = 'Sahdheeq1001@gmail.com';

const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 20) {
    return false;
  }
  entry.count += 1;
  return true;
}

let writeQueue: Promise<void> = Promise.resolve();

function serializeWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function ensureJsonFile(filePath: string): Promise<void> {
  try {
    await fsp.access(filePath);
  } catch {
    await fsp.writeFile(filePath, '[]\n', 'utf8');
  }
}

async function ensureStorageReady(): Promise<void> {
  await fsp.mkdir(CMS_IMAGES_DIR, { recursive: true });
  await ensureJsonFile(DESIGNS_PATH);
  await ensureJsonFile(CERTIFICATES_PATH);
  await ensureJsonFile(PROJECTS_PATH);
}

async function readJsonList<T>(filePath: string): Promise<T[]> {
  await ensureStorageReady();
  try {
    const raw = await fsp.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

async function writeJsonList<T>(filePath: string, items: T[]): Promise<void> {
  await ensureStorageReady();
  const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  await fsp.writeFile(tempPath, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
  await fsp.rename(tempPath, filePath);
}

async function readStoredAdminCredential(): Promise<StoredAdminCredential | null> {
  try {
    const raw = await fsp.readFile(ADMIN_CRED_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (parsed.salt && parsed.hash && parsed.createdAt) {
      return parsed as StoredAdminCredential;
    }
    return null;
  } catch {
    return null;
  }
}

function getConfiguredEnvPassword(): string {
  return (process.env.ADMIN_PASSWORD ?? '').trim();
}

async function getAdminAuthStatus(): Promise<{
  hasEnvPassword: boolean;
  needsSetup: boolean;
}> {
  const envPass = getConfiguredEnvPassword();
  if (envPass.length > 0) {
    return { hasEnvPassword: true, needsSetup: false };
  }
  const stored = await readStoredAdminCredential();
  return { hasEnvPassword: false, needsSetup: !stored };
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

  return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

function parseImageDataUrl(
  dataUrl: string
): { buffer: Buffer; ext: 'webp' | 'png' | 'jpg'; mimeType: string } | null {
  const match =
    /^data:(image\/(webp|png|jpeg|jpg));base64,([A-Za-z0-9+/=]+)$/.exec(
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

function sanitizeOptionalHttpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function sanitizeStringArray(
  value: unknown,
  maxItems: number,
  maxItemLen: number
): string[] {
  if (!Array.isArray(value)) return [];
  const cleaned: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxItemLen);
    if (trimmed && !cleaned.includes(trimmed)) {
      cleaned.push(trimmed);
    }
    if (cleaned.length >= maxItems) break;
  }
  return cleaned;
}

function parseOptionalDimension(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return rounded > 0 && rounded <= 10000 ? rounded : undefined;
}

function slugifyTitle(title: string, existingSlugs: Set<string>): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'project';
  if (!existingSlugs.has(base)) return base;
  let counter = 2;
  while (existingSlugs.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

function formatProjectIndex(idx: number): string {
  return String(idx + 1).padStart(2, '0');
}

function reindexProjects(
  projects: StoredTechProjectItem[]
): StoredTechProjectItem[] {
  return projects.map((project, idx) => ({
    ...project,
    index: formatProjectIndex(idx),
  }));
}

async function removeManagedImageByUrl(imageUrl: string): Promise<void> {
  const prefixes = ['/api/cms/assets/', '/api/designs/assets/'];
  for (const prefix of prefixes) {
    if (!imageUrl.startsWith(prefix)) continue;
    const filename = path.basename(imageUrl.slice(prefix.length));
    if (!SAFE_ASSET_PATTERN.test(filename)) return;
    const dirs = [CMS_IMAGES_DIR, LEGACY_IMAGES_DIR];
    for (const dir of dirs) {
      const target = path.resolve(dir, filename);
      if (!target.startsWith(`${dir}${path.sep}`)) continue;
      try {
        await fsp.unlink(target);
      } catch {
        // Ignore missing file on cleanup
      }
    }
    return;
  }
}

function isRequestHttps(req: Request): boolean {
  const proto = String(req.get('x-forwarded-proto') || '').split(',')[0].trim();
  return req.secure || proto === 'https';
}

function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const https = isRequestHttps(req);
  if (https) {
    res.cookie(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
      maxAge: SESSION_TTL_MS,
    });
  } else {
    res.cookie(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_MS,
    });
  }
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  const https = isRequestHttps(req);
  if (https) {
    res.clearCookie(ADMIN_SESSION_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    });
  } else {
    res.clearCookie(ADMIN_SESSION_COOKIE, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
    });
  }
}

function enforceMutationOrigin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const allowed = isTrustedMutationOrigin({
    originHeader: req.get('origin') || undefined,
    hostHeader: req.get('host') || undefined,
    forwardedHostHeader: req.get('x-forwarded-host') || undefined,
    requestedWithHeader: req.get('x-requested-with') || undefined,
  });

  if (!allowed) {
    res.status(403).json({
      error: 'Forbidden request origin or missing security header.',
    });
    return;
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[ADMIN_SESSION_COOKIE];
  const session = verifySessionToken(token, SESSION_SECRET);
  if (!session) {
    res.status(401).json({
      error: 'Administrator authentication is required.',
    });
    return;
  }
  next();
}

function serveManagedAssetFromDir(
  dir: string,
  req: Request,
  res: Response
): void {
  const rawFilename = String(req.params.filename || '');
  if (!SAFE_ASSET_PATTERN.test(rawFilename)) {
    res.status(400).json({ error: 'Invalid asset filename.' });
    return;
  }

  const candidates = [
    path.resolve(dir, rawFilename),
    path.resolve(LEGACY_IMAGES_DIR, rawFilename),
  ];

  for (let i = 0; i < candidates.length; i += 1) {
    const baseDir = i === 0 ? dir : LEGACY_IMAGES_DIR;
    const candidate = candidates[i];
    if (
      candidate.startsWith(`${baseDir}${path.sep}`) &&
      fs.existsSync(candidate)
    ) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(candidate);
      return;
    }
  }

  res.status(404).json({ error: 'Image asset not found.' });
}

interface IncomingProjectImagePayload {
  id?: unknown;
  existingUrl?: unknown;
  imageDataUrl?: unknown;
  alt?: unknown;
  caption?: unknown;
  width?: unknown;
  height?: unknown;
  byteSize?: unknown;
  format?: unknown;
  isPrimary?: unknown;
}

async function processProjectImages(
  projectId: string,
  projectTitle: string,
  rawImages: unknown,
  existingImages: StoredTechProjectImage[]
): Promise<{
  images: StoredTechProjectImage[];
  newlySavedUrls: string[];
  removedUrls: string[];
  error?: string;
}> {
  if (!Array.isArray(rawImages)) {
    return { images: [], newlySavedUrls: [], removedUrls: [] };
  }
  if (rawImages.length > 10) {
    return {
      images: [],
      newlySavedUrls: [],
      removedUrls: [],
      error: 'A maximum of 10 screenshots can be attached per project.',
    };
  }

  const existingByUrl = new Map(existingImages.map((img) => [img.imageUrl, img]));
  const result: StoredTechProjectImage[] = [];
  const newlySavedUrls: string[] = [];

  for (const rawEntry of rawImages) {
    const entry = (rawEntry ?? {}) as IncomingProjectImagePayload;
    const isPrimary = Boolean(entry.isPrimary);
    const caption = sanitizeText(entry.caption, 160) || undefined;
    const customAlt = sanitizeText(entry.alt, 180);

    if (
      typeof entry.imageDataUrl === 'string' &&
      entry.imageDataUrl.trim().length > 0
    ) {
      const parsed = parseImageDataUrl(entry.imageDataUrl);
      if (!parsed) {
        for (const url of newlySavedUrls) {
          await removeManagedImageByUrl(url);
        }
        return {
          images: [],
          newlySavedUrls: [],
          removedUrls: [],
          error:
            'Each uploaded project screenshot must be a valid PNG, JPEG, or WebP image under 5 MB.',
        };
      }

      const imgId = `pimg-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
      const filename = `${projectId}-${imgId}.${parsed.ext}`;
      const filePath = path.resolve(CMS_IMAGES_DIR, filename);
      await fsp.writeFile(filePath, parsed.buffer);
      const imageUrl = `/api/cms/assets/${filename}`;
      newlySavedUrls.push(imageUrl);

      const width = parseOptionalDimension(entry.width);
      const height = parseOptionalDimension(entry.height);
      const format =
        sanitizeText(entry.format, 48) ||
        `${parsed.ext.toUpperCase()}${
          width && height ? ` · ${width}×${height}` : ''
        }`;

      result.push({
        id: imgId,
        imageUrl,
        alt: customAlt || `${projectTitle} screenshot ${result.length + 1}`,
        caption,
        width,
        height,
        byteSize: parsed.buffer.length,
        format,
        isPrimary,
      });
      continue;
    }

    if (typeof entry.existingUrl === 'string') {
      const existing = existingByUrl.get(entry.existingUrl);
      if (existing) {
        result.push({
          ...existing,
          alt: customAlt || existing.alt,
          caption: caption ?? existing.caption,
          isPrimary,
        });
      }
    }
  }

  // Normalize so strictly 1 image is primary when >= 1 images exist
  if (result.length > 0) {
    const firstPrimaryIdx = result.findIndex((img) => img.isPrimary);
    const resolvedIdx = firstPrimaryIdx === -1 ? 0 : firstPrimaryIdx;
    for (let i = 0; i < result.length; i += 1) {
      result[i].isPrimary = i === resolvedIdx;
    }
  }

  const keptUrls = new Set(result.map((img) => img.imageUrl));
  const removedUrls = existingImages
    .map((img) => img.imageUrl)
    .filter((url) => !keptUrls.has(url));

  return { images: result, newlySavedUrls, removedUrls };
}

async function startServer() {
  await ensureStorageReady();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '28mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Public Read-Only Endpoints (Zero Mutation Access)
  // ---------------------------------------------------------------------------
  app.get('/api/designs', async (_req: Request, res: Response) => {
    try {
      const items = await readJsonList<StoredDesignItem>(DESIGNS_PATH);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ items });
    } catch {
      res.status(500).json({ error: 'Unable to load graphic design projects.' });
    }
  });

  app.get('/api/certificates', async (_req: Request, res: Response) => {
    try {
      const items =
        await readJsonList<StoredCertificateItem>(CERTIFICATES_PATH);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ items });
    } catch {
      res.status(500).json({ error: 'Unable to load certificates.' });
    }
  });

  app.get('/api/projects', async (_req: Request, res: Response) => {
    try {
      const items = await readJsonList<StoredTechProjectItem>(PROJECTS_PATH);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ items });
    } catch {
      res.status(500).json({ error: 'Unable to load tech projects.' });
    }
  });

  app.get('/api/cms/assets/:filename', (req: Request, res: Response) => {
    serveManagedAssetFromDir(CMS_IMAGES_DIR, req, res);
  });

  app.get('/api/designs/assets/:filename', (req: Request, res: Response) => {
    serveManagedAssetFromDir(CMS_IMAGES_DIR, req, res);
  });

  // ---------------------------------------------------------------------------
  // Private Administrator Authentication Endpoints
  // ---------------------------------------------------------------------------
  app.get('/api/admin/session', async (req: Request, res: Response) => {
    try {
      const status = await getAdminAuthStatus();
      const cookies = parseCookies(req.headers.cookie);
      const token = cookies[ADMIN_SESSION_COOKIE];
      const session = verifySessionToken(token, SESSION_SECRET);
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        authenticated: Boolean(session),
        needsSetup: status.needsSetup,
        adminEmail: ADMIN_EMAIL,
      });
    } catch {
      res.status(500).json({ error: 'Unable to check admin session.' });
    }
  });

  app.post(
    '/api/admin/setup',
    enforceMutationOrigin,
    async (req: Request, res: Response) => {
      if (!checkAuthRateLimit(req.ip || 'unknown')) {
        res.status(429).json({
          error: 'Too many authentication attempts. Please wait a few minutes.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const password =
        typeof body.password === 'string' ? body.password.trim() : '';
      const confirmPassword =
        typeof body.confirmPassword === 'string'
          ? body.confirmPassword.trim()
          : '';

      if (password.length < 8 || password.length > 128) {
        res.status(400).json({
          error: 'Administrator password must be between 8 and 128 characters.',
        });
        return;
      }
      if (password !== confirmPassword) {
        res.status(400).json({
          error: 'Passwords do not match.',
        });
        return;
      }

      try {
        let alreadyClaimed = false;
        await serializeWrite(async () => {
          const status = await getAdminAuthStatus();
          if (!status.needsSetup) {
            alreadyClaimed = true;
            return;
          }
          const cred = hashAdminPassword(password);
          try {
            await fsp.writeFile(
              ADMIN_CRED_PATH,
              `${JSON.stringify(cred, null, 2)}\n`,
              { encoding: 'utf8', flag: 'wx' }
            );
          } catch {
            alreadyClaimed = true;
          }
        });

        if (alreadyClaimed) {
          res.status(409).json({
            error: 'Administrator password is already configured.',
          });
          return;
        }

        const token = createSessionToken(SESSION_SECRET);
        setAdminSessionCookie(req, res, token);
        res.status(201).json({
          authenticated: true,
          needsSetup: false,
          adminEmail: ADMIN_EMAIL,
        });
      } catch {
        res.status(500).json({ error: 'Unable to save admin credentials.' });
      }
    }
  );

  app.post(
    '/api/admin/login',
    enforceMutationOrigin,
    async (req: Request, res: Response) => {
      if (!checkAuthRateLimit(req.ip || 'unknown')) {
        res.status(429).json({
          error: 'Too many login attempts. Please wait a few minutes.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const password =
        typeof body.password === 'string' ? body.password.trim() : '';

      if (!password) {
        res.status(400).json({ error: 'Enter the administrator passcode.' });
        return;
      }

      try {
        const status = await getAdminAuthStatus();
        if (status.needsSetup) {
          res.status(409).json({
            error: 'Administrator password has not been set up yet.',
          });
          return;
        }

        let isValid = false;
        const envPass = getConfiguredEnvPassword();
        if (envPass) {
          isValid = verifyEnvAdminPassword(password, envPass);
        } else {
          const stored = await readStoredAdminCredential();
          if (stored) {
            isValid = verifyStoredAdminPassword(password, stored);
          }
        }

        if (!isValid) {
          res.status(401).json({ error: 'Invalid administrator passcode.' });
          return;
        }

        const token = createSessionToken(SESSION_SECRET);
        setAdminSessionCookie(req, res, token);
        res.json({
          authenticated: true,
          needsSetup: false,
          adminEmail: ADMIN_EMAIL,
        });
      } catch {
        res.status(500).json({ error: 'Authentication check failed.' });
      }
    }
  );

  app.post(
    '/api/admin/logout',
    enforceMutationOrigin,
    (req: Request, res: Response) => {
      clearAdminSessionCookie(req, res);
      res.json({ authenticated: false });
    }
  );

  // ---------------------------------------------------------------------------
  // Admin-Protected CMS Mutations: Graphics Design
  // ---------------------------------------------------------------------------
  app.post(
    '/api/admin/designs',
    enforceMutationOrigin,
    requireAdmin,
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = sanitizeText(body.title, 120);
      const description = sanitizeText(body.description, 400);
      const categoryLabel =
        sanitizeText(body.categoryLabel, 48) || 'Graphic Design';
      const imageDataUrl =
        typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';

      if (title.length < 2) {
        res
          .status(400)
          .json({ error: 'Project title must be at least 2 characters.' });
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
          error: 'Please provide a valid PNG, JPEG, or WebP image under 5 MB.',
        });
        return;
      }

      try {
        const id = `design-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
        const filename = `${id}.${parsedImage.ext}`;
        const imagePath = path.resolve(CMS_IMAGES_DIR, filename);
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
          imageUrl: `/api/cms/assets/${filename}`,
          imageAlt: `${title} — ${categoryLabel}`,
          width,
          height,
          byteSize,
          createdAt: now,
          updatedAt: now,
        };

        await serializeWrite(async () => {
          const items = await readJsonList<StoredDesignItem>(DESIGNS_PATH);
          items.push(item);
          await writeJsonList(DESIGNS_PATH, items);
        });

        res.status(201).json({ item });
      } catch {
        res
          .status(500)
          .json({ error: 'Failed to save graphic design project.' });
      }
    }
  );

  app.put(
    '/api/admin/designs/:id',
    enforceMutationOrigin,
    requireAdmin,
    async (req: Request, res: Response) => {
      const id = String(req.params.id || '');
      if (!SAFE_ID_PATTERN.test(id)) {
        res.status(400).json({ error: 'Invalid project identifier.' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = sanitizeText(body.title, 120);
      const description = sanitizeText(body.description, 400);
      const categoryLabel =
        sanitizeText(body.categoryLabel, 48) || 'Graphic Design';
      const imageDataUrl =
        typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';

      if (title.length < 2) {
        res
          .status(400)
          .json({ error: 'Project title must be at least 2 characters.' });
        return;
      }
      if (description.length < 4) {
        res
          .status(400)
          .json({ error: 'Project description must be at least 4 characters.' });
        return;
      }

      let replacementImage: {
        buffer: Buffer;
        ext: 'webp' | 'png' | 'jpg';
        mimeType: string;
      } | null = null;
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
          const items = await readJsonList<StoredDesignItem>(DESIGNS_PATH);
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
            const targetPath = path.resolve(CMS_IMAGES_DIR, filename);
            await fsp.writeFile(targetPath, replacementImage.buffer);

            previousImageToDelete = existing.imageUrl;
            nextImageUrl = `/api/cms/assets/${filename}`;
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
          await writeJsonList(DESIGNS_PATH, items);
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
        res
          .status(500)
          .json({ error: 'Failed to update graphic design project.' });
      }
    }
  );

  app.delete(
    '/api/admin/designs/:id',
    enforceMutationOrigin,
    requireAdmin,
    async (req: Request, res: Response) => {
      const id = String(req.params.id || '');
      if (!SAFE_ID_PATTERN.test(id)) {
        res.status(400).json({ error: 'Invalid project identifier.' });
        return;
      }

      try {
        let deletedItem: StoredDesignItem | null = null;

        await serializeWrite(async () => {
          const items = await readJsonList<StoredDesignItem>(DESIGNS_PATH);
          const index = items.findIndex((entry) => entry.id === id);
          if (index === -1) return;

          deletedItem = items[index];
          items.splice(index, 1);
          await writeJsonList(DESIGNS_PATH, items);
        });

        if (!deletedItem) {
          res.status(404).json({ error: 'Graphic design project not found.' });
          return;
        }

        await removeManagedImageByUrl((deletedItem as StoredDesignItem).imageUrl);
        res.json({ deletedId: id });
      } catch {
        res
          .status(500)
          .json({ error: 'Failed to delete graphic design project.' });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // Admin-Protected CMS Mutations: Certificates & Credentials
  // ---------------------------------------------------------------------------
  app.post(
    '/api/admin/certificates',
    enforceMutationOrigin,
    requireAdmin,
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = sanitizeText(body.title, 140);
      const issuer = sanitizeText(body.issuer, 120);
      const issueDate = sanitizeText(body.issueDate, 48);
      const kind = sanitizeText(body.kind, 64) || 'Professional Certification';
      const detail = sanitizeText(body.detail, 500);
      const rawCredentialUrl =
        typeof body.credentialUrl === 'string' ? body.credentialUrl.trim() : '';
      const credentialUrl = rawCredentialUrl
        ? sanitizeOptionalHttpUrl(rawCredentialUrl)
        : undefined;
      const imageDataUrl =
        typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';

      if (title.length < 2) {
        res.status(400).json({
          error: 'Certificate title must be at least 2 characters.',
        });
        return;
      }
      if (issuer.length < 2) {
        res.status(400).json({
          error: 'Issuing organization must be at least 2 characters.',
        });
        return;
      }
      if (issueDate.length < 2) {
        res.status(400).json({
          error: 'Issue date must be at least 2 characters.',
        });
        return;
      }
      if (detail.length < 4) {
        res.status(400).json({
          error: 'Certificate description must be at least 4 characters.',
        });
        return;
      }
      if (rawCredentialUrl && !credentialUrl) {
        res.status(400).json({
          error: 'Credential URL must start with https:// or http://.',
        });
        return;
      }

      const parsedImage = parseImageDataUrl(imageDataUrl);
      if (!parsedImage) {
        res.status(400).json({
          error:
            'Please upload a valid certificate image (PNG, JPEG, or WebP) under 5 MB.',
        });
        return;
      }

      try {
        const id = `cert-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
        const filename = `${id}.${parsedImage.ext}`;
        const imagePath = path.resolve(CMS_IMAGES_DIR, filename);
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

        const item: StoredCertificateItem = {
          id,
          title,
          issuer,
          issueDate,
          kind,
          detail,
          imageUrl: `/api/cms/assets/${filename}`,
          imageAlt: `${title} — ${issuer}`,
          format,
          credentialUrl,
          width,
          height,
          byteSize,
          createdAt: now,
          updatedAt: now,
        };

        await serializeWrite(async () => {
          const items =
            await readJsonList<StoredCertificateItem>(CERTIFICATES_PATH);
          items.push(item);
          await writeJsonList(CERTIFICATES_PATH, items);
        });

        res.status(201).json({ item });
      } catch {
        res.status(500).json({ error: 'Failed to save certificate.' });
      }
    }
  );

  app.put(
    '/api/admin/certificates/:id',
    enforceMutationOrigin,
    requireAdmin,
    async (req: Request, res: Response) => {
      const id = String(req.params.id || '');
      if (!SAFE_ID_PATTERN.test(id)) {
        res.status(400).json({ error: 'Invalid certificate identifier.' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = sanitizeText(body.title, 140);
      const issuer = sanitizeText(body.issuer, 120);
      const issueDate = sanitizeText(body.issueDate, 48);
      const kind = sanitizeText(body.kind, 64) || 'Professional Certification';
      const detail = sanitizeText(body.detail, 500);
      const rawCredentialUrl =
        typeof body.credentialUrl === 'string' ? body.credentialUrl.trim() : '';
      const credentialUrl = rawCredentialUrl
        ? sanitizeOptionalHttpUrl(rawCredentialUrl)
        : undefined;
      const imageDataUrl =
        typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';

      if (title.length < 2 || issuer.length < 2 || issueDate.length < 2) {
        res.status(400).json({
          error: 'Title, issuer, and issue date are required.',
        });
        return;
      }
      if (detail.length < 4) {
        res.status(400).json({
          error: 'Certificate description must be at least 4 characters.',
        });
        return;
      }
      if (rawCredentialUrl && !credentialUrl) {
        res.status(400).json({
          error: 'Credential URL must start with https:// or http://.',
        });
        return;
      }

      let replacementImage: {
        buffer: Buffer;
        ext: 'webp' | 'png' | 'jpg';
        mimeType: string;
      } | null = null;
      if (imageDataUrl.length > 0) {
        replacementImage = parseImageDataUrl(imageDataUrl);
        if (!replacementImage) {
          res.status(400).json({
            error:
              'Replacement certificate image must be PNG, JPEG, or WebP under 5 MB.',
          });
          return;
        }
      }

      try {
        let updatedItem: StoredCertificateItem | null = null;
        let previousImageToDelete: string | null = null;

        await serializeWrite(async () => {
          const items =
            await readJsonList<StoredCertificateItem>(CERTIFICATES_PATH);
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
            const targetPath = path.resolve(CMS_IMAGES_DIR, filename);
            await fsp.writeFile(targetPath, replacementImage.buffer);

            previousImageToDelete = existing.imageUrl;
            nextImageUrl = `/api/cms/assets/${filename}`;
            nextWidth = parseOptionalDimension(body.width) ?? existing.width;
            nextHeight = parseOptionalDimension(body.height) ?? existing.height;
            nextByteSize = replacementImage.buffer.length;
            nextFormat =
              sanitizeText(body.format, 48) ||
              `${replacementImage.ext.toUpperCase()}${
                nextWidth && nextHeight ? ` · ${nextWidth}×${nextHeight}` : ''
              }`;
          }

          updatedItem = {
            ...existing,
            title,
            issuer,
            issueDate,
            kind,
            detail,
            credentialUrl,
            format: nextFormat,
            imageUrl: nextImageUrl,
            imageAlt: `${title} — ${issuer}`,
            width: nextWidth,
            height: nextHeight,
            byteSize: nextByteSize,
            updatedAt: new Date().toISOString(),
          };

          items[index] = updatedItem;
          await writeJsonList(CERTIFICATES_PATH, items);
        });

        if (!updatedItem) {
          res.status(404).json({ error: 'Certificate not found.' });
          return;
        }

        if (previousImageToDelete) {
          await removeManagedImageByUrl(previousImageToDelete);
        }

        res.json({ item: updatedItem });
      } catch {
        res.status(500).json({ error: 'Failed to update certificate.' });
      }
    }
  );

  app.delete(
    '/api/admin/certificates/:id',
    enforceMutationOrigin,
    requireAdmin,
    async (req: Request, res: Response) => {
      const id = String(req.params.id || '');
      if (!SAFE_ID_PATTERN.test(id)) {
        res.status(400).json({ error: 'Invalid certificate identifier.' });
        return;
      }

      try {
        let deletedItem: StoredCertificateItem | null = null;

        await serializeWrite(async () => {
          const items =
            await readJsonList<StoredCertificateItem>(CERTIFICATES_PATH);
          const index = items.findIndex((entry) => entry.id === id);
          if (index === -1) return;

          deletedItem = items[index];
          items.splice(index, 1);
          await writeJsonList(CERTIFICATES_PATH, items);
        });

        if (!deletedItem) {
          res.status(404).json({ error: 'Certificate not found.' });
          return;
        }

        await removeManagedImageByUrl(
          (deletedItem as StoredCertificateItem).imageUrl
        );
        res.json({ deletedId: id });
      } catch {
        res.status(500).json({ error: 'Failed to delete certificate.' });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // Admin-Protected CMS Mutations: Tech Projects (Multi-Image Support)
  // ---------------------------------------------------------------------------
  app.post(
    '/api/admin/projects',
    enforceMutationOrigin,
    requireAdmin,
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = sanitizeText(body.title, 120);
      const tagline = sanitizeText(body.tagline, 180);
      const categoryLabel =
        sanitizeText(body.categoryLabel, 64) || 'Full-Stack Web Platform';
      const role = sanitizeText(body.role, 100);
      const overview = sanitizeText(body.overview, 1200);
      const architectureNote =
        sanitizeText(body.architectureNote, 600) ||
        'Modular frontend-backend architecture structured for fast low-bandwidth delivery.';
      const technologies = sanitizeStringArray(body.technologies, 20, 48);
      const highlights = sanitizeStringArray(body.highlights, 10, 220);

      const rawLiveUrl =
        typeof body.liveUrl === 'string' ? body.liveUrl.trim() : '';
      const liveUrl = rawLiveUrl
        ? sanitizeOptionalHttpUrl(rawLiveUrl)
        : undefined;
      const rawRepoUrl =
        typeof body.repoUrl === 'string' ? body.repoUrl.trim() : '';
      const repoUrl = rawRepoUrl
        ? sanitizeOptionalHttpUrl(rawRepoUrl)
        : undefined;

      const diagramVariant =
        body.diagramVariant === 'typography-grid' ||
        body.diagramVariant === 'curriculum-architecture'
          ? body.diagramVariant
          : 'systems-blueprint';

      if (title.length < 2) {
        res
          .status(400)
          .json({ error: 'Project name must be at least 2 characters.' });
        return;
      }
      if (tagline.length < 4) {
        res
          .status(400)
          .json({ error: 'Summary headline must be at least 4 characters.' });
        return;
      }
      if (role.length < 2) {
        res.status(400).json({ error: 'Project role is required.' });
        return;
      }
      if (overview.length < 10) {
        res.status(400).json({
          error: 'Project description must be at least 10 characters.',
        });
        return;
      }
      if (rawLiveUrl && !liveUrl) {
        res
          .status(400)
          .json({ error: 'Live URL must start with https:// or http://.' });
        return;
      }
      if (rawRepoUrl && !repoUrl) {
        res
          .status(400)
          .json({ error: 'GitHub URL must start with https:// or http://.' });
        return;
      }

      const id = `proj-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
      const imageResult = await processProjectImages(
        id,
        title,
        body.images,
        []
      );
      if (imageResult.error) {
        res.status(400).json({ error: imageResult.error });
        return;
      }

      try {
        let createdItem: StoredTechProjectItem | null = null;
        await serializeWrite(async () => {
          const items = await readJsonList<StoredTechProjectItem>(PROJECTS_PATH);
          const existingSlugs = new Set(items.map((p) => p.slug));
          const now = new Date().toISOString();

          createdItem = {
            id,
            slug: slugifyTitle(title, existingSlugs),
            index: formatProjectIndex(items.length),
            title,
            tagline,
            categoryLabel,
            role,
            overview,
            architectureNote,
            technologies,
            highlights,
            diagramVariant,
            images: imageResult.images,
            liveUrl,
            repoUrl,
            createdAt: now,
            updatedAt: now,
          };

          items.push(createdItem);
          await writeJsonList(PROJECTS_PATH, reindexProjects(items));
        });

        res.status(201).json({ item: createdItem });
      } catch {
        for (const url of imageResult.newlySavedUrls) {
          await removeManagedImageByUrl(url);
        }
        res.status(500).json({ error: 'Failed to save tech project.' });
      }
    }
  );

  app.put(
    '/api/admin/projects/:id',
    enforceMutationOrigin,
    requireAdmin,
    async (req: Request, res: Response) => {
      const id = String(req.params.id || '');
      if (!SAFE_ID_PATTERN.test(id)) {
        res.status(400).json({ error: 'Invalid project identifier.' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = sanitizeText(body.title, 120);
      const tagline = sanitizeText(body.tagline, 180);
      const categoryLabel =
        sanitizeText(body.categoryLabel, 64) || 'Full-Stack Web Platform';
      const role = sanitizeText(body.role, 100);
      const overview = sanitizeText(body.overview, 1200);
      const architectureNote =
        sanitizeText(body.architectureNote, 600) ||
        'Modular frontend-backend architecture structured for fast low-bandwidth delivery.';
      const technologies = sanitizeStringArray(body.technologies, 20, 48);
      const highlights = sanitizeStringArray(body.highlights, 10, 220);

      const rawLiveUrl =
        typeof body.liveUrl === 'string' ? body.liveUrl.trim() : '';
      const liveUrl = rawLiveUrl
        ? sanitizeOptionalHttpUrl(rawLiveUrl)
        : undefined;
      const rawRepoUrl =
        typeof body.repoUrl === 'string' ? body.repoUrl.trim() : '';
      const repoUrl = rawRepoUrl
        ? sanitizeOptionalHttpUrl(rawRepoUrl)
        : undefined;

      const diagramVariant =
        body.diagramVariant === 'typography-grid' ||
        body.diagramVariant === 'curriculum-architecture'
          ? body.diagramVariant
          : 'systems-blueprint';

      if (title.length < 2 || tagline.length < 4 || role.length < 2) {
        res.status(400).json({
          error: 'Project name, summary headline, and role are required.',
        });
        return;
      }
      if (overview.length < 10) {
        res.status(400).json({
          error: 'Project description must be at least 10 characters.',
        });
        return;
      }
      if (rawLiveUrl && !liveUrl) {
        res
          .status(400)
          .json({ error: 'Live URL must start with https:// or http://.' });
        return;
      }
      if (rawRepoUrl && !repoUrl) {
        res
          .status(400)
          .json({ error: 'GitHub URL must start with https:// or http://.' });
        return;
      }

      try {
        const currentList =
          await readJsonList<StoredTechProjectItem>(PROJECTS_PATH);
        const existingMatch = currentList.find((p) => p.id === id);
        if (!existingMatch) {
          res.status(404).json({ error: 'Tech project not found.' });
          return;
        }

        const imageResult = await processProjectImages(
          id,
          title,
          body.images,
          existingMatch.images
        );
        if (imageResult.error) {
          res.status(400).json({ error: imageResult.error });
          return;
        }

        let updatedItem: StoredTechProjectItem | null = null;
        await serializeWrite(async () => {
          const items =
            await readJsonList<StoredTechProjectItem>(PROJECTS_PATH);
          const index = items.findIndex((entry) => entry.id === id);
          if (index === -1) return;

          const existing = items[index];
          updatedItem = {
            ...existing,
            title,
            tagline,
            categoryLabel,
            role,
            overview,
            architectureNote,
            technologies,
            highlights,
            diagramVariant,
            images: imageResult.images,
            liveUrl,
            repoUrl,
            updatedAt: new Date().toISOString(),
          };

          items[index] = updatedItem;
          await writeJsonList(PROJECTS_PATH, reindexProjects(items));
        });

        for (const url of imageResult.removedUrls) {
          await removeManagedImageByUrl(url);
        }

        res.json({ item: updatedItem });
      } catch {
        res.status(500).json({ error: 'Failed to update tech project.' });
      }
    }
  );

  app.delete(
    '/api/admin/projects/:id',
    enforceMutationOrigin,
    requireAdmin,
    async (req: Request, res: Response) => {
      const id = String(req.params.id || '');
      if (!SAFE_ID_PATTERN.test(id)) {
        res.status(400).json({ error: 'Invalid project identifier.' });
        return;
      }

      try {
        let deletedItem: StoredTechProjectItem | null = null;

        await serializeWrite(async () => {
          const items =
            await readJsonList<StoredTechProjectItem>(PROJECTS_PATH);
          const index = items.findIndex((entry) => entry.id === id);
          if (index === -1) return;

          deletedItem = items[index];
          items.splice(index, 1);
          await writeJsonList(PROJECTS_PATH, reindexProjects(items));
        });

        if (!deletedItem) {
          res.status(404).json({ error: 'Tech project not found.' });
          return;
        }

        for (const img of (deletedItem as StoredTechProjectItem).images) {
          await removeManagedImageByUrl(img.imageUrl);
        }

        res.json({ deletedId: id });
      } catch {
        res.status(500).json({ error: 'Failed to delete tech project.' });
      }
    }
  );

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
