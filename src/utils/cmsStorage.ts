import {
  JOURNAL_TOPIC_OPTIONS,
  PROFILE,
  type CertificateItem,
  type DisplayPictureItem,
  type GraphicDesignPiece,
  type JournalEntry,
  type JournalTopic,
  type TechProjectImage,
  type TechProjectItem,
} from '../data/portfolioData';
import {
  isValidOptionalHttpUrl,
  normalizeProjectImages,
  parseParagraphs,
  validateAdminPasswordStrength,
  validateCertificateFormInput,
  validateJournalFormInput,
  validateProjectFormInput,
} from './cmsValidation';
import { validateDesignFormInput } from './designValidation';

export interface AdminSessionState {
  authenticated: boolean;
  needsSetup: boolean;
  adminEmail: string;
}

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

export interface SaveCertificatePayload {
  title: string;
  issuer: string;
  issueDate: string;
  kind: string;
  detail: string;
  credentialUrl?: string;
  format?: string;
  imageDataUrl?: string;
  width?: number;
  height?: number;
  byteSize?: number;
}

export interface SaveProjectImagePayload {
  id?: string;
  existingUrl?: string;
  imageDataUrl?: string;
  alt?: string;
  caption?: string;
  width?: number;
  height?: number;
  byteSize?: number;
  format?: string;
  isPrimary: boolean;
}

export interface SaveProjectPayload {
  title: string;
  tagline: string;
  categoryLabel: string;
  role: string;
  overview: string;
  architectureNote?: string;
  technologies: string[];
  highlights: string[];
  diagramVariant:
    | 'systems-blueprint'
    | 'typography-grid'
    | 'curriculum-architecture';
  images: SaveProjectImagePayload[];
  liveUrl?: string;
  repoUrl?: string;
}

export interface SaveJournalPayload {
  title: string;
  topic: Exclude<JournalTopic, 'all'>;
  publishedLabel: string;
  summary: string;
  content: string;
  externalUrl?: string;
  externalLabel?: string;
}

export interface SaveDisplayPicturePayload {
  imageDataUrl?: string;
  caption?: string;
  imageAlt?: string;
  format?: string;
  width?: number;
  height?: number;
  byteSize?: number;
}

export interface StoredPasscodeRecord {
  saltHex: string;
  hashHex: string;
  iterations: number;
  updatedAt: string;
}

type CmsStoreName =
  | 'designs'
  | 'certificates'
  | 'projects'
  | 'journal'
  | 'settings';

const DB_NAME = 'bukarr_portfolio_cms_v1';
const DB_VERSION = 3;
const PASSCODE_STORAGE_KEY = 'bukarr_cms_passcode_v1';
const SESSION_STORAGE_KEY = 'bukarr_cms_session_v1';
const PBKDF2_ITERATIONS = 100_000;
const DISPLAY_PICTURE_ID = 'hero-display-picture' as const;

const memoryStores: Record<CmsStoreName, unknown[]> = {
  designs: [],
  certificates: [],
  projects: [],
  journal: [],
  settings: [],
};
let memoryPasscodeRecord: StoredPasscodeRecord | null = null;
let memorySessionUnlocked = false;

// ---------------------------------------------------------------------------
// Pure Helpers & Record Builders (Node-Testable)
// ---------------------------------------------------------------------------
function generateId(prefix: string): string {
  const randomPart =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${randomPart}`;
}

export function isValidImageDataUrl(value: string | undefined): boolean {
  if (typeof value !== 'string') return false;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(
    value.trim()
  );
}

export function isAllowedStoredImageUrl(value: string | undefined): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    (isValidImageDataUrl(trimmed) || isValidOptionalHttpUrl(trimmed))
  );
}

export function slugifyProjectTitle(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `project-${Date.now().toString(36)}`;
}

export function createUniqueProjectSlug(
  title: string,
  existingProjects: TechProjectItem[],
  excludeId?: string
): string {
  const base = slugifyProjectTitle(title);
  const used = new Set(
    existingProjects
      .filter((item) => item.id !== excludeId)
      .map((item) => item.slug)
  );
  if (!used.has(base)) return base;

  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export function reindexProjects(items: TechProjectItem[]): TechProjectItem[] {
  return items.map((item, idx) => ({
    ...item,
    index: String(idx + 1).padStart(2, '0'),
  }));
}

export function buildDesignRecord(
  payload: SaveDesignPayload,
  now = new Date().toISOString()
): GraphicDesignPiece {
  if (!isValidImageDataUrl(payload.imageDataUrl)) {
    throw new Error('Please upload a valid PNG, JPEG, or WebP artwork image.');
  }
  const validation = validateDesignFormInput({
    title: payload.title,
    description: payload.description,
    categoryLabel: payload.categoryLabel,
    hasImage: true,
  });
  if (!validation.isValid) {
    const firstError =
      Object.values(validation.errors).find(Boolean) ||
      'Invalid design project fields.';
    throw new Error(firstError);
  }

  return {
    id: generateId('design'),
    title: payload.title.trim(),
    description: payload.description.trim(),
    categoryLabel: payload.categoryLabel.trim(),
    format: payload.format?.trim() || 'Image',
    imageUrl: (payload.imageDataUrl ?? '').trim(),
    imageAlt: `${payload.title.trim()} — ${payload.categoryLabel.trim()}`,
    width: payload.width,
    height: payload.height,
    byteSize: payload.byteSize,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildUpdatedDesignRecord(
  existing: GraphicDesignPiece,
  payload: SaveDesignPayload,
  now = new Date().toISOString()
): GraphicDesignPiece {
  const nextImageUrl = payload.imageDataUrl
    ? payload.imageDataUrl.trim()
    : existing.imageUrl;

  if (payload.imageDataUrl && !isValidImageDataUrl(payload.imageDataUrl)) {
    throw new Error('Please upload a valid PNG, JPEG, or WebP artwork image.');
  }

  const validation = validateDesignFormInput({
    title: payload.title,
    description: payload.description,
    categoryLabel: payload.categoryLabel,
    hasImage: Boolean(nextImageUrl),
  });
  if (!validation.isValid) {
    const firstError =
      Object.values(validation.errors).find(Boolean) ||
      'Invalid design project fields.';
    throw new Error(firstError);
  }

  return {
    ...existing,
    title: payload.title.trim(),
    description: payload.description.trim(),
    categoryLabel: payload.categoryLabel.trim(),
    format: payload.format?.trim() || existing.format,
    imageUrl: nextImageUrl,
    imageAlt: `${payload.title.trim()} — ${payload.categoryLabel.trim()}`,
    width: payload.width ?? existing.width,
    height: payload.height ?? existing.height,
    byteSize: payload.byteSize ?? existing.byteSize,
    updatedAt: now,
  };
}

export function buildCertificateRecord(
  payload: SaveCertificatePayload,
  now = new Date().toISOString()
): CertificateItem {
  if (!isValidImageDataUrl(payload.imageDataUrl)) {
    throw new Error('Please upload a valid PNG, JPEG, or WebP certificate image.');
  }
  const validation = validateCertificateFormInput({
    title: payload.title,
    issuer: payload.issuer,
    issueDate: payload.issueDate,
    kind: payload.kind,
    detail: payload.detail,
    credentialUrl: payload.credentialUrl ?? '',
    hasImage: true,
  });
  if (!validation.isValid) {
    const firstError =
      Object.values(validation.errors).find(Boolean) ||
      'Invalid certificate fields.';
    throw new Error(firstError);
  }

  return {
    id: generateId('cert'),
    title: payload.title.trim(),
    issuer: payload.issuer.trim(),
    issueDate: payload.issueDate.trim(),
    kind: payload.kind.trim(),
    detail: payload.detail.trim(),
    credentialUrl: payload.credentialUrl?.trim() || undefined,
    imageUrl: (payload.imageDataUrl ?? '').trim(),
    imageAlt: `${payload.title.trim()} — ${payload.issuer.trim()}`,
    format: payload.format?.trim() || 'Image',
    width: payload.width,
    height: payload.height,
    byteSize: payload.byteSize,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildUpdatedCertificateRecord(
  existing: CertificateItem,
  payload: SaveCertificatePayload,
  now = new Date().toISOString()
): CertificateItem {
  const nextImageUrl = payload.imageDataUrl
    ? payload.imageDataUrl.trim()
    : existing.imageUrl;

  if (payload.imageDataUrl && !isValidImageDataUrl(payload.imageDataUrl)) {
    throw new Error('Please upload a valid PNG, JPEG, or WebP certificate image.');
  }

  const validation = validateCertificateFormInput({
    title: payload.title,
    issuer: payload.issuer,
    issueDate: payload.issueDate,
    kind: payload.kind,
    detail: payload.detail,
    credentialUrl: payload.credentialUrl ?? '',
    hasImage: Boolean(nextImageUrl),
  });
  if (!validation.isValid) {
    const firstError =
      Object.values(validation.errors).find(Boolean) ||
      'Invalid certificate fields.';
    throw new Error(firstError);
  }

  return {
    ...existing,
    title: payload.title.trim(),
    issuer: payload.issuer.trim(),
    issueDate: payload.issueDate.trim(),
    kind: payload.kind.trim(),
    detail: payload.detail.trim(),
    credentialUrl: payload.credentialUrl?.trim() || undefined,
    imageUrl: nextImageUrl,
    imageAlt: `${payload.title.trim()} — ${payload.issuer.trim()}`,
    format: payload.format?.trim() || existing.format,
    width: payload.width ?? existing.width,
    height: payload.height ?? existing.height,
    byteSize: payload.byteSize ?? existing.byteSize,
    updatedAt: now,
  };
}

function resolveProjectImages(
  title: string,
  rawImages: SaveProjectImagePayload[]
): TechProjectImage[] {
  if (!Array.isArray(rawImages)) return [];
  if (rawImages.length > 10) {
    throw new Error('You can attach up to 10 screenshots per project.');
  }

  const resolved: TechProjectImage[] = [];
  for (let idx = 0; idx < rawImages.length; idx += 1) {
    const img = rawImages[idx];
    const imageUrl = isValidImageDataUrl(img.imageDataUrl)
      ? (img.imageDataUrl ?? '').trim()
      : isAllowedStoredImageUrl(img.existingUrl)
        ? img.existingUrl.trim()
        : '';

    if (!imageUrl) {
      throw new Error(`Screenshot #${idx + 1} is missing a valid image.`);
    }

    resolved.push({
      id: img.id?.trim() || generateId('proj-img'),
      imageUrl,
      alt: img.alt?.trim() || `${title.trim()} screenshot ${idx + 1}`,
      caption: img.caption?.trim() || undefined,
      width: img.width,
      height: img.height,
      byteSize: img.byteSize,
      format: img.format?.trim() || undefined,
      isPrimary: Boolean(img.isPrimary),
    });
  }

  return normalizeProjectImages(resolved);
}

export function buildProjectRecord(
  payload: SaveProjectPayload,
  existingProjects: TechProjectItem[],
  now = new Date().toISOString()
): TechProjectItem {
  const validation = validateProjectFormInput({
    title: payload.title,
    tagline: payload.tagline,
    categoryLabel: payload.categoryLabel,
    role: payload.role,
    overview: payload.overview,
    architectureNote: payload.architectureNote,
    liveUrl: payload.liveUrl,
    repoUrl: payload.repoUrl,
  });
  if (!validation.isValid) {
    const firstError =
      Object.values(validation.errors).find(Boolean) ||
      'Invalid project fields.';
    throw new Error(firstError);
  }

  const images = resolveProjectImages(payload.title, payload.images);
  const slug = createUniqueProjectSlug(payload.title, existingProjects);

  return {
    id: generateId('proj'),
    slug,
    index: String(existingProjects.length + 1).padStart(2, '0'),
    title: payload.title.trim(),
    tagline: payload.tagline.trim(),
    categoryLabel: payload.categoryLabel.trim(),
    role: payload.role.trim(),
    overview: payload.overview.trim(),
    architectureNote: payload.architectureNote?.trim() || '',
    technologies: payload.technologies
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 16),
    highlights: payload.highlights
      .map((h) => h.trim())
      .filter(Boolean)
      .slice(0, 10),
    diagramVariant: payload.diagramVariant || 'systems-blueprint',
    images,
    liveUrl: payload.liveUrl?.trim() || undefined,
    repoUrl: payload.repoUrl?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildUpdatedProjectRecord(
  existing: TechProjectItem,
  payload: SaveProjectPayload,
  existingProjects: TechProjectItem[],
  now = new Date().toISOString()
): TechProjectItem {
  const validation = validateProjectFormInput({
    title: payload.title,
    tagline: payload.tagline,
    categoryLabel: payload.categoryLabel,
    role: payload.role,
    overview: payload.overview,
    architectureNote: payload.architectureNote,
    liveUrl: payload.liveUrl,
    repoUrl: payload.repoUrl,
  });
  if (!validation.isValid) {
    const firstError =
      Object.values(validation.errors).find(Boolean) ||
      'Invalid project fields.';
    throw new Error(firstError);
  }

  const images = resolveProjectImages(payload.title, payload.images);
  const slug =
    existing.title.trim().toLowerCase() === payload.title.trim().toLowerCase()
      ? existing.slug
      : createUniqueProjectSlug(payload.title, existingProjects, existing.id);

  return {
    ...existing,
    slug,
    title: payload.title.trim(),
    tagline: payload.tagline.trim(),
    categoryLabel: payload.categoryLabel.trim(),
    role: payload.role.trim(),
    overview: payload.overview.trim(),
    architectureNote: payload.architectureNote?.trim() || '',
    technologies: payload.technologies
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 16),
    highlights: payload.highlights
      .map((h) => h.trim())
      .filter(Boolean)
      .slice(0, 10),
    diagramVariant: payload.diagramVariant || existing.diagramVariant,
    images,
    liveUrl: payload.liveUrl?.trim() || undefined,
    repoUrl: payload.repoUrl?.trim() || undefined,
    updatedAt: now,
  };
}

export function slugifyJournalTitle(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || `journal-${Date.now().toString(36)}`;
}

export function createUniqueJournalSlug(
  title: string,
  existingEntries: JournalEntry[],
  excludeId?: string
): string {
  const base = slugifyJournalTitle(title);
  const used = new Set(
    existingEntries
      .filter((item) => item.id !== excludeId)
      .map((item) => item.slug)
  );
  if (!used.has(base)) return base;

  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

function resolveJournalTopicLabel(topic: Exclude<JournalTopic, 'all'>): string {
  return (
    JOURNAL_TOPIC_OPTIONS.find((opt) => opt.id === topic)?.label ??
    'Software Engineering'
  );
}

export function buildJournalRecord(
  payload: SaveJournalPayload,
  existingEntries: JournalEntry[],
  now = new Date().toISOString()
): JournalEntry {
  const validation = validateJournalFormInput({
    title: payload.title,
    topic: payload.topic,
    publishedLabel: payload.publishedLabel,
    summary: payload.summary,
    content: payload.content,
    externalUrl: payload.externalUrl,
    externalLabel: payload.externalLabel,
  });
  if (!validation.isValid) {
    const firstError =
      Object.values(validation.errors).find(Boolean) ||
      'Invalid journal article fields.';
    throw new Error(firstError);
  }

  const slug = createUniqueJournalSlug(payload.title, existingEntries);
  const paragraphs = parseParagraphs(payload.content);

  return {
    id: generateId('journal'),
    slug,
    topic: payload.topic,
    topicLabel: resolveJournalTopicLabel(payload.topic),
    publishedLabel: payload.publishedLabel.trim(),
    title: payload.title.trim(),
    summary: payload.summary.trim(),
    paragraphs,
    externalUrl: payload.externalUrl?.trim() || undefined,
    externalLabel: payload.externalLabel?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildUpdatedJournalRecord(
  existing: JournalEntry,
  payload: SaveJournalPayload,
  existingEntries: JournalEntry[],
  now = new Date().toISOString()
): JournalEntry {
  const validation = validateJournalFormInput({
    title: payload.title,
    topic: payload.topic,
    publishedLabel: payload.publishedLabel,
    summary: payload.summary,
    content: payload.content,
    externalUrl: payload.externalUrl,
    externalLabel: payload.externalLabel,
  });
  if (!validation.isValid) {
    const firstError =
      Object.values(validation.errors).find(Boolean) ||
      'Invalid journal article fields.';
    throw new Error(firstError);
  }

  const slug =
    existing.title.trim().toLowerCase() === payload.title.trim().toLowerCase()
      ? existing.slug
      : createUniqueJournalSlug(payload.title, existingEntries, existing.id);

  return {
    ...existing,
    slug,
    topic: payload.topic,
    topicLabel: resolveJournalTopicLabel(payload.topic),
    publishedLabel: payload.publishedLabel.trim(),
    title: payload.title.trim(),
    summary: payload.summary.trim(),
    paragraphs: parseParagraphs(payload.content),
    externalUrl: payload.externalUrl?.trim() || undefined,
    externalLabel: payload.externalLabel?.trim() || undefined,
    updatedAt: now,
  };
}

export function buildDisplayPictureRecord(
  payload: SaveDisplayPicturePayload,
  existing: DisplayPictureItem | null = null,
  now = new Date().toISOString()
): DisplayPictureItem {
  const nextImageUrl = payload.imageDataUrl
    ? payload.imageDataUrl.trim()
    : existing?.imageUrl ?? '';

  if (payload.imageDataUrl && !isValidImageDataUrl(payload.imageDataUrl)) {
    throw new Error('Please upload a valid PNG, JPEG, or WebP portrait image.');
  }
  if (!nextImageUrl) {
    throw new Error('Please upload a valid PNG, JPEG, or WebP portrait image.');
  }

  const captionTrimmed = payload.caption?.trim();
  const altTrimmed = payload.imageAlt?.trim();

  return {
    id: DISPLAY_PICTURE_ID,
    imageUrl: nextImageUrl,
    imageAlt:
      altTrimmed ||
      existing?.imageAlt ||
      `Portrait of ${PROFILE.name} (${PROFILE.moniker})`,
    caption: captionTrimmed || undefined,
    format: payload.format?.trim() || existing?.format || 'Image',
    width: payload.width ?? existing?.width,
    height: payload.height ?? existing?.height,
    byteSize: payload.byteSize ?? existing?.byteSize,
    updatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Web Crypto Passcode Hashing (Pure Frontend Studio Lock)
// ---------------------------------------------------------------------------
function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePasscodeHex(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      'Web Crypto API is unavailable in this browser context.'
    );
  }
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltCopy = new Uint8Array(salt.byteLength);
  saltCopy.set(salt);
  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return toHex(new Uint8Array(derivedBits));
}

export async function hashPasscode(
  password: string,
  iterations = PBKDF2_ITERATIONS
): Promise<StoredPasscodeRecord> {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  const hashHex = await derivePasscodeHex(password, salt, iterations);
  return {
    saltHex: toHex(salt),
    hashHex,
    iterations,
    updatedAt: new Date().toISOString(),
  };
}

export async function verifyPasscode(
  password: string,
  record: StoredPasscodeRecord
): Promise<boolean> {
  if (!password || !record.saltHex || !record.hashHex) {
    return false;
  }
  const candidateHex = await derivePasscodeHex(
    password,
    fromHex(record.saltHex),
    record.iterations || PBKDF2_ITERATIONS
  );
  return constantTimeEqualHex(candidateHex, record.hashHex);
}

// ---------------------------------------------------------------------------
// IndexedDB Persistence Layer (with In-Memory Fallback)
// ---------------------------------------------------------------------------
function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openCmsDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('designs')) {
        db.createObjectStore('designs', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('certificates')) {
        db.createObjectStore('certificates', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('journal')) {
        db.createObjectStore('journal', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Unable to open browser storage.'));
  });
}

async function readStoreItems<T extends { createdAt?: string }>(
  storeName: CmsStoreName
): Promise<T[]> {
  if (!hasIndexedDb()) {
    return [...(memoryStores[storeName] as T[])];
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openCmsDatabase();
    const items = await new Promise<T[]>((resolve, reject) => {
      const tx = db!.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () =>
        reject(req.error ?? new Error(`Failed reading ${storeName}.`));
    });
    return items.sort((a, b) =>
      String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? ''))
    );
  } catch {
    return [...(memoryStores[storeName] as T[])];
  } finally {
    db?.close();
  }
}

async function writeStoreItems<T>(
  storeName: CmsStoreName,
  items: T[]
): Promise<void> {
  memoryStores[storeName] = [...items];
  if (!hasIndexedDb()) return;

  let db: IDBDatabase | null = null;
  try {
    db = await openCmsDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error(`Failed saving ${storeName}.`));
      tx.onabort = () =>
        reject(tx.error ?? new Error(`Storage transaction aborted for ${storeName}.`));
    });
  } finally {
    db?.close();
  }
}

function readStoredPasscode(): StoredPasscodeRecord | null {
  if (typeof window === 'undefined') return memoryPasscodeRecord;
  try {
    const raw = window.localStorage.getItem(PASSCODE_STORAGE_KEY);
    if (!raw) return memoryPasscodeRecord;
    const parsed = JSON.parse(raw) as StoredPasscodeRecord;
    if (parsed?.saltHex && parsed?.hashHex) {
      return parsed;
    }
    return null;
  } catch {
    return memoryPasscodeRecord;
  }
}

function writeStoredPasscode(record: StoredPasscodeRecord): void {
  memoryPasscodeRecord = record;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PASSCODE_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Fallback remains in memory if localStorage is blocked
  }
}

function readSessionUnlocked(): boolean {
  if (typeof window === 'undefined') return memorySessionUnlocked;
  try {
    return window.sessionStorage.getItem(SESSION_STORAGE_KEY) === '1';
  } catch {
    return memorySessionUnlocked;
  }
}

function writeSessionUnlocked(unlocked: boolean): void {
  memorySessionUnlocked = unlocked;
  if (typeof window === 'undefined') return;
  try {
    if (unlocked) {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, '1');
    } else {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore restricted sessionStorage errors
  }
}

function requireStudioSession(): void {
  const stored = readStoredPasscode();
  if (!stored || !readSessionUnlocked()) {
    throw new Error('Administrator sign-in required.');
  }
}

// ---------------------------------------------------------------------------
// Public Portfolio Fetchers (Browser IndexedDB)
// ---------------------------------------------------------------------------
export async function fetchDesigns(): Promise<GraphicDesignPiece[]> {
  return readStoreItems<GraphicDesignPiece>('designs');
}

export async function fetchCertificates(): Promise<CertificateItem[]> {
  return readStoreItems<CertificateItem>('certificates');
}

export async function fetchProjects(): Promise<TechProjectItem[]> {
  const items = await readStoreItems<TechProjectItem>('projects');
  return reindexProjects(items);
}

export async function fetchJournalEntries(): Promise<JournalEntry[]> {
  const items = await readStoreItems<JournalEntry>('journal');
  return [...items].reverse();
}

export async function fetchDisplayPicture(): Promise<DisplayPictureItem | null> {
  const items = await readStoreItems<
    DisplayPictureItem & { createdAt?: string }
  >('settings');
  return items.find((item) => item.id === DISPLAY_PICTURE_ID) ?? null;
}

// ---------------------------------------------------------------------------
// Studio Passcode Lock (Browser Web Crypto + SessionStorage)
// ---------------------------------------------------------------------------
export async function fetchAdminSession(): Promise<AdminSessionState> {
  const stored = readStoredPasscode();
  return {
    authenticated: Boolean(stored && readSessionUnlocked()),
    needsSetup: !stored,
    adminEmail: PROFILE.email,
  };
}

export async function setupAdminPassword(
  password: string,
  confirmPassword: string
): Promise<AdminSessionState> {
  if (readStoredPasscode()) {
    throw new Error('Administrator passcode is already configured.');
  }
  const strengthError = validateAdminPasswordStrength(password);
  if (strengthError) {
    throw new Error(strengthError);
  }
  if (password.trim() !== confirmPassword.trim()) {
    throw new Error('Passwords do not match.');
  }

  const record = await hashPasscode(password.trim());
  writeStoredPasscode(record);
  writeSessionUnlocked(true);

  return {
    authenticated: true,
    needsSetup: false,
    adminEmail: PROFILE.email,
  };
}

export async function loginAdmin(password: string): Promise<AdminSessionState> {
  const stored = readStoredPasscode();
  if (!stored) {
    throw new Error('Set an administrator passcode first.');
  }
  const isValid = await verifyPasscode(password.trim(), stored);
  if (!isValid) {
    throw new Error('Invalid administrator password.');
  }
  writeSessionUnlocked(true);

  return {
    authenticated: true,
    needsSetup: false,
    adminEmail: PROFILE.email,
  };
}

export async function logoutAdmin(): Promise<void> {
  writeSessionUnlocked(false);
}

// ---------------------------------------------------------------------------
// Studio Content Mutations (Browser IndexedDB)
// ---------------------------------------------------------------------------
export async function createAdminDesign(
  payload: SaveDesignPayload
): Promise<GraphicDesignPiece> {
  requireStudioSession();
  const existing = await readStoreItems<GraphicDesignPiece>('designs');
  const created = buildDesignRecord(payload);
  await writeStoreItems('designs', [...existing, created]);
  return created;
}

export async function updateAdminDesign(
  id: string,
  payload: SaveDesignPayload
): Promise<GraphicDesignPiece> {
  requireStudioSession();
  const existing = await readStoreItems<GraphicDesignPiece>('designs');
  const target = existing.find((item) => item.id === id);
  if (!target) {
    throw new Error('Design project not found.');
  }
  const updated = buildUpdatedDesignRecord(target, payload);
  await writeStoreItems(
    'designs',
    existing.map((item) => (item.id === id ? updated : item))
  );
  return updated;
}

export async function deleteAdminDesign(id: string): Promise<void> {
  requireStudioSession();
  const existing = await readStoreItems<GraphicDesignPiece>('designs');
  await writeStoreItems(
    'designs',
    existing.filter((item) => item.id !== id)
  );
}

export async function createAdminCertificate(
  payload: SaveCertificatePayload
): Promise<CertificateItem> {
  requireStudioSession();
  const existing = await readStoreItems<CertificateItem>('certificates');
  const created = buildCertificateRecord(payload);
  await writeStoreItems('certificates', [...existing, created]);
  return created;
}

export async function updateAdminCertificate(
  id: string,
  payload: SaveCertificatePayload
): Promise<CertificateItem> {
  requireStudioSession();
  const existing = await readStoreItems<CertificateItem>('certificates');
  const target = existing.find((item) => item.id === id);
  if (!target) {
    throw new Error('Certificate not found.');
  }
  const updated = buildUpdatedCertificateRecord(target, payload);
  await writeStoreItems(
    'certificates',
    existing.map((item) => (item.id === id ? updated : item))
  );
  return updated;
}

export async function deleteAdminCertificate(id: string): Promise<void> {
  requireStudioSession();
  const existing = await readStoreItems<CertificateItem>('certificates');
  await writeStoreItems(
    'certificates',
    existing.filter((item) => item.id !== id)
  );
}

export async function createAdminProject(
  payload: SaveProjectPayload
): Promise<TechProjectItem> {
  requireStudioSession();
  const existing = await readStoreItems<TechProjectItem>('projects');
  const created = buildProjectRecord(payload, existing);
  const next = reindexProjects([...existing, created]);
  await writeStoreItems('projects', next);
  return next.find((item) => item.id === created.id) ?? created;
}

export async function updateAdminProject(
  id: string,
  payload: SaveProjectPayload
): Promise<TechProjectItem> {
  requireStudioSession();
  const existing = await readStoreItems<TechProjectItem>('projects');
  const target = existing.find((item) => item.id === id);
  if (!target) {
    throw new Error('Tech project not found.');
  }
  const updated = buildUpdatedProjectRecord(target, payload, existing);
  const next = reindexProjects(
    existing.map((item) => (item.id === id ? updated : item))
  );
  await writeStoreItems('projects', next);
  return next.find((item) => item.id === updated.id) ?? updated;
}

export async function deleteAdminProject(id: string): Promise<void> {
  requireStudioSession();
  const existing = await readStoreItems<TechProjectItem>('projects');
  const next = reindexProjects(existing.filter((item) => item.id !== id));
  await writeStoreItems('projects', next);
}

export async function createAdminJournalEntry(
  payload: SaveJournalPayload
): Promise<JournalEntry> {
  requireStudioSession();
  const existing = await readStoreItems<JournalEntry>('journal');
  const created = buildJournalRecord(payload, existing);
  await writeStoreItems('journal', [...existing, created]);
  return created;
}

export async function updateAdminJournalEntry(
  id: string,
  payload: SaveJournalPayload
): Promise<JournalEntry> {
  requireStudioSession();
  const existing = await readStoreItems<JournalEntry>('journal');
  const target = existing.find((item) => item.id === id);
  if (!target) {
    throw new Error('Journal article not found.');
  }
  const updated = buildUpdatedJournalRecord(target, payload, existing);
  await writeStoreItems(
    'journal',
    existing.map((item) => (item.id === id ? updated : item))
  );
  return updated;
}

export async function deleteAdminJournalEntry(id: string): Promise<void> {
  requireStudioSession();
  const existing = await readStoreItems<JournalEntry>('journal');
  await writeStoreItems(
    'journal',
    existing.filter((item) => item.id !== id)
  );
}

export async function saveAdminDisplayPicture(
  payload: SaveDisplayPicturePayload
): Promise<DisplayPictureItem> {
  requireStudioSession();
  const existing = await fetchDisplayPicture();
  const next = buildDisplayPictureRecord(payload, existing);
  await writeStoreItems('settings', [next]);
  return next;
}

export async function deleteAdminDisplayPicture(): Promise<void> {
  requireStudioSession();
  await writeStoreItems('settings', []);
}
