import type { GraphicDesignPiece } from '../data/portfolioData';

export interface SaveDesignPayload {
  title: string;
  description: string;
  categoryLabel: string;
  format?: string;
  imageDataUrl?: string;
  width?: number;
  height?: number;
  byteSize?: number;
}

const IDB_NAME = 'bukarr-design-portfolio-db';
const IDB_STORE = 'designs';
const IDB_VERSION = 1;

function openFallbackDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Persistent storage is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Unable to open local design storage.'));
  });
}

async function idbGetAllDesigns(): Promise<GraphicDesignPiece[]> {
  const db = await openFallbackDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as GraphicDesignPiece[]) ?? [];
      items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('Unable to read saved designs.'));
  });
}

async function idbPutDesign(item: GraphicDesignPiece): Promise<GraphicDesignPiece> {
  const db = await openFallbackDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.put(item);
    req.onsuccess = () => resolve(item);
    req.onerror = () => reject(req.error ?? new Error('Unable to save design locally.'));
  });
}

async function idbDeleteDesign(id: string): Promise<void> {
  const db = await openFallbackDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () =>
      reject(req.error ?? new Error('Unable to delete local design.'));
  });
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (data?.error && typeof data.error === 'string') {
      return data.error;
    }
  } catch {
    // Ignore non-JSON body
  }
  return fallback;
}

function isApiMissingOrUnreachable(status?: number): boolean {
  return status === undefined || status === 404 || status === 502 || status === 503;
}

export async function fetchDesigns(): Promise<GraphicDesignPiece[]> {
  try {
    const response = await fetch('/api/designs', { cache: 'no-store' });
    if (response.ok) {
      const payload = (await response.json()) as { items?: GraphicDesignPiece[] };
      return Array.isArray(payload.items) ? payload.items : [];
    }
    if (!isApiMissingOrUnreachable(response.status)) {
      throw new Error(
        await parseErrorMessage(response, 'Could not load design projects.')
      );
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('fetch')) {
      // Fall through to IndexedDB only for transport/missing API errors
    }
  }

  return idbGetAllDesigns();
}

export async function createDesign(
  payload: SaveDesignPayload
): Promise<GraphicDesignPiece> {
  try {
    const response = await fetch('/api/designs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      const data = (await response.json()) as { item: GraphicDesignPiece };
      return data.item;
    }

    if (!isApiMissingOrUnreachable(response.status)) {
      throw new Error(
        await parseErrorMessage(response, 'Failed to publish design project.')
      );
    }
  } catch (err) {
    if (err instanceof Error && !(err instanceof TypeError)) {
      throw err;
    }
  }

  // IndexedDB fallback only when API server is absent (e.g., static preview)
  if (!payload.imageDataUrl) {
    throw new Error('Please upload an image before publishing.');
  }
  const now = new Date().toISOString();
  const piece: GraphicDesignPiece = {
    id: `design-${Date.now().toString(36)}`,
    title: payload.title.trim(),
    description: payload.description.trim(),
    categoryLabel: payload.categoryLabel.trim() || 'Graphic Design',
    format: payload.format || 'WebP',
    imageUrl: payload.imageDataUrl,
    imageAlt: `${payload.title.trim()} — ${payload.categoryLabel.trim() || 'Graphic Design'}`,
    width: payload.width,
    height: payload.height,
    byteSize: payload.byteSize,
    createdAt: now,
    updatedAt: now,
  };
  return idbPutDesign(piece);
}

export async function updateDesign(
  id: string,
  payload: SaveDesignPayload,
  existingItem: GraphicDesignPiece
): Promise<GraphicDesignPiece> {
  try {
    const response = await fetch(`/api/designs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      const data = (await response.json()) as { item: GraphicDesignPiece };
      return data.item;
    }

    if (!isApiMissingOrUnreachable(response.status)) {
      throw new Error(
        await parseErrorMessage(response, 'Failed to update design project.')
      );
    }
  } catch (err) {
    if (err instanceof Error && !(err instanceof TypeError)) {
      throw err;
    }
  }

  const updated: GraphicDesignPiece = {
    ...existingItem,
    title: payload.title.trim(),
    description: payload.description.trim(),
    categoryLabel: payload.categoryLabel.trim() || 'Graphic Design',
    format: payload.format || existingItem.format,
    imageUrl: payload.imageDataUrl || existingItem.imageUrl,
    imageAlt: `${payload.title.trim()} — ${payload.categoryLabel.trim() || 'Graphic Design'}`,
    width: payload.width ?? existingItem.width,
    height: payload.height ?? existingItem.height,
    byteSize: payload.byteSize ?? existingItem.byteSize,
    updatedAt: new Date().toISOString(),
  };
  return idbPutDesign(updated);
}

export async function deleteDesign(id: string): Promise<void> {
  try {
    const response = await fetch(`/api/designs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });

    if (response.ok) {
      return;
    }

    if (!isApiMissingOrUnreachable(response.status)) {
      throw new Error(
        await parseErrorMessage(response, 'Failed to delete design project.')
      );
    }
  } catch (err) {
    if (err instanceof Error && !(err instanceof TypeError)) {
      throw err;
    }
  }

  await idbDeleteDesign(id);
}
