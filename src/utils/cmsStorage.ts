import { signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import {
  DEFAULT_PROFILE_CONTENT,
  JOURNAL_TOPIC_OPTIONS,
  PROFILE,
  type CertificateItem,
  type CustomCvItem,
  type DisplayPictureItem,
  type EditableProfileContent,
  type GraphicDesignPiece,
  type JournalEntry,
  type JournalTopic,
  type PortfolioBackupSnapshot,
  type TechProjectImage,
  type TechProjectItem,
} from '../data/portfolioData';
import {
  ADMIN_EMAIL_DISPLAY,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isAuthorizedAdminUser,
  OperationType,
  waitForAuthReady,
} from '../lib/firebase';
import {
  isValidOptionalHttpUrl,
  isValidPdfDataUrl,
  MAX_CV_BYTES,
  normalizeProjectImages,
  parseParagraphs,
  sanitizeEditableProfileContent,
  validateAdminPasswordStrength,
  validateCertificateFormInput,
  validateJournalFormInput,
  validatePortfolioBackupSnapshot,
  validateProjectFormInput,
} from './cmsValidation';
import { validateDesignFormInput } from './designValidation';

export interface AdminSessionState {
  authenticated: boolean;
  needsSetup: boolean;
  adminEmail: string;
  isUnauthorized?: boolean;
  signedInEmail?: string | null;
  uid?: string | null;
}

export interface LegacyLocalCounts {
  designs: number;
  certificates: number;
  projects: number;
  journal: number;
  hasDisplayPicture: boolean;
  hasCustomCv: boolean;
  hasProfileContent: boolean;
  total: number;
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
  published?: boolean;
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
  published?: boolean;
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
  published?: boolean;
}

export interface SaveJournalPayload {
  title: string;
  topic: Exclude<JournalTopic, 'all'>;
  publishedLabel: string;
  summary: string;
  content: string;
  externalUrl?: string;
  externalLabel?: string;
  published?: boolean;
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

export interface SaveCustomCvPayload {
  fileName: string;
  dataUrl: string;
  byteSize: number;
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

type LocalEditKey =
  | 'designs'
  | 'certificates'
  | 'projects'
  | 'journal'
  | 'displayPicture'
  | 'customCv'
  | 'profileContent';

const DB_NAME = 'bukarr_portfolio_cms_v1';
const DB_VERSION = 3;
const PASSCODE_STORAGE_KEY = 'bukarr_cms_passcode_v1';
const SESSION_STORAGE_KEY = 'bukarr_cms_session_v1';
const LOCAL_EDITS_STORAGE_KEY = 'bukarr_cms_local_edits_v1';
const DISPLAY_PICTURE_HINT_KEY = 'bukarr_cms_dp_hint_v1';
const DISPLAY_PICTURE_CACHE_KEY = 'bukarr_cms_dp_cache_v1';
const PROFILE_CONTENT_CACHE_KEY = 'bukarr_cms_profile_cache_v1';
const MAX_DP_LOCAL_CACHE_BYTES = 400_000;
const PBKDF2_ITERATIONS = 100_000;
const DISPLAY_PICTURE_ID = 'hero-display-picture' as const;
const CUSTOM_CV_ID = 'custom-cv' as const;
const PROFILE_CONTENT_ID = 'profile-content' as const;
const FIRESTORE_LIST_LIMIT = 50;
export const CV_CHUNK_SIZE = 500_000;
const MAX_CV_CHUNKS = 12;
const MEDIA_REF_PREFIX = 'media://';

const memoryStores: Record<CmsStoreName, unknown[]> = {
  designs: [],
  certificates: [],
  projects: [],
  journal: [],
  settings: [],
};
let memoryLocalEdits: Partial<Record<LocalEditKey, boolean>> = {};
let memoryPasscodeRecord: StoredPasscodeRecord | null = null;
let memorySessionUnlocked = false;
let cachedStaticSnapshot: PortfolioBackupSnapshot | null | undefined = undefined;

export function splitStringIntoChunks(
  input: string,
  chunkSize = CV_CHUNK_SIZE
): string[] {
  if (!input) return [];
  const safeSize = Math.max(1, Math.floor(chunkSize));
  const chunks: string[] = [];
  for (let i = 0; i < input.length; i += safeSize) {
    chunks.push(input.slice(i, i + safeSize));
  }
  return chunks;
}

export function joinStringChunks(chunks: string[]): string {
  return chunks.join('');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((entry) => stripUndefinedDeep(entry)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

function buildMediaId(projectId: string, imageId: string): string {
  return sanitizeFirestoreId(`${projectId}_${imageId}`);
}

function getMediaIdFromUrl(url: string | undefined): string | null {
  if (!url || !url.startsWith(MEDIA_REF_PREFIX)) return null;
  const id = url.slice(MEDIA_REF_PREFIX.length).trim();
  return id ? id : null;
}

function sortCmsRecords<T extends { createdAt?: string; sortOrder?: number }>(
  list: T[]
): T[] {
  return [...list].sort((a, b) => {
    const aHasOrder = typeof a.sortOrder === 'number';
    const bHasOrder = typeof b.sortOrder === 'number';
    if (aHasOrder && bHasOrder) {
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    }
    if (aHasOrder) return -1;
    if (bHasOrder) return 1;
    return String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? ''));
  });
}

function stripServerTimestamps<T extends Record<string, unknown>>(
  data: T
): Omit<T, 'serverCreatedAt' | 'serverUpdatedAt'> {
  const copy = { ...data };
  delete copy.serverCreatedAt;
  delete copy.serverUpdatedAt;
  return copy;
}

function isFirestoreQuotaOrSizeError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('exceeds the maximum allowed size')) {
    return new Error(
      'This upload is too large for a single cloud record. Please compress or choose a smaller file.'
    );
  }
  if (msg.includes('Quota exceeded')) {
    return new Error(
      'Daily Firestore free-tier quota exceeded. Quota resets at midnight Pacific time.'
    );
  }
  return err instanceof Error ? err : new Error(msg);
}
let inflightSnapshotPromise: Promise<PortfolioBackupSnapshot | null> | null =
  null;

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
    published: payload.published !== false,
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
    published:
      typeof payload.published === 'boolean'
        ? payload.published
        : existing.published !== false,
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
    published: payload.published !== false,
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
    published:
      typeof payload.published === 'boolean'
        ? payload.published
        : existing.published !== false,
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
    published: payload.published !== false,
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
    published:
      typeof payload.published === 'boolean'
        ? payload.published
        : existing.published !== false,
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
    published: payload.published !== false,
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
    published:
      typeof payload.published === 'boolean'
        ? payload.published
        : existing.published !== false,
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

export function buildCustomCvRecord(
  payload: SaveCustomCvPayload,
  now = new Date().toISOString()
): CustomCvItem {
  const cleanName = payload.fileName.trim();
  if (!cleanName || !/\.pdf$/i.test(cleanName)) {
    throw new Error('Please upload a valid PDF file (.pdf).');
  }
  if (!isValidPdfDataUrl(payload.dataUrl)) {
    throw new Error('Uploaded file must be a valid PDF document.');
  }
  if (!Number.isFinite(payload.byteSize) || payload.byteSize <= 0) {
    throw new Error('Uploaded PDF file appears empty.');
  }
  if (payload.byteSize > MAX_CV_BYTES) {
    throw new Error('Custom CV PDF must be 4 MB or smaller.');
  }
  return {
    id: CUSTOM_CV_ID,
    fileName: cleanName.slice(0, 120),
    dataUrl: payload.dataUrl.trim(),
    byteSize: Math.round(payload.byteSize),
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

async function readStoreItems<
  T extends { createdAt?: string; sortOrder?: number },
>(storeName: CmsStoreName): Promise<T[]> {
  const sortItems = (list: T[]): T[] =>
    [...list].sort((a, b) => {
      const aHasOrder = typeof a.sortOrder === 'number';
      const bHasOrder = typeof b.sortOrder === 'number';
      if (aHasOrder && bHasOrder) {
        return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      }
      if (aHasOrder) return -1;
      if (bHasOrder) return 1;
      return String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? ''));
    });

  if (!hasIndexedDb()) {
    return sortItems(memoryStores[storeName] as T[]);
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
    return sortItems(items);
  } catch {
    return sortItems(memoryStores[storeName] as T[]);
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

function readLocalEdits(): Partial<Record<LocalEditKey, boolean>> {
  if (typeof window === 'undefined') return memoryLocalEdits;
  try {
    const raw = window.localStorage.getItem(LOCAL_EDITS_STORAGE_KEY);
    if (!raw) return memoryLocalEdits;
    const parsed = JSON.parse(raw) as Partial<Record<LocalEditKey, boolean>>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return memoryLocalEdits;
  }
}

function markLocalEdited(key: LocalEditKey): void {
  const next = { ...readLocalEdits(), [key]: true };
  memoryLocalEdits = next;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_EDITS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write errors
  }
}

function hasLocalEdit(key: LocalEditKey): boolean {
  return Boolean(readLocalEdits()[key]);
}

function writeDisplayPictureHint(hasCustom: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (hasCustom) {
      window.localStorage.setItem(DISPLAY_PICTURE_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(DISPLAY_PICTURE_HINT_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

export function hasCustomDisplayPictureHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DISPLAY_PICTURE_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function writeCachedDisplayPicture(item: DisplayPictureItem | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!item || !item.imageUrl || !isValidImageDataUrl(item.imageUrl)) {
      window.localStorage.removeItem(DISPLAY_PICTURE_CACHE_KEY);
      return;
    }
    const approxBytes = item.imageUrl.length;
    if (approxBytes > MAX_DP_LOCAL_CACHE_BYTES) {
      // Keep IndexedDB as source of truth for large images to respect localStorage quota
      window.localStorage.removeItem(DISPLAY_PICTURE_CACHE_KEY);
      return;
    }
    window.localStorage.setItem(DISPLAY_PICTURE_CACHE_KEY, JSON.stringify(item));
  } catch {
    // Ignore quota/storage errors — IndexedDB still persists the portrait
    try {
      window.localStorage.removeItem(DISPLAY_PICTURE_CACHE_KEY);
    } catch {
      // Ignore cleanup failure
    }
  }
}

export function readCachedDisplayPicture(): DisplayPictureItem | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DISPLAY_PICTURE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DisplayPictureItem;
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.id === DISPLAY_PICTURE_ID &&
      isAllowedStoredImageUrl(parsed.imageUrl)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedProfileContent(item: EditableProfileContent | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!item) {
      window.localStorage.removeItem(PROFILE_CONTENT_CACHE_KEY);
      return;
    }
    window.localStorage.setItem(PROFILE_CONTENT_CACHE_KEY, JSON.stringify(item));
  } catch {
    // Ignore storage write errors
  }
}

export function readCachedProfileContent(): EditableProfileContent {
  if (typeof window === 'undefined') return DEFAULT_PROFILE_CONTENT;
  try {
    const raw = window.localStorage.getItem(PROFILE_CONTENT_CACHE_KEY);
    if (!raw) return DEFAULT_PROFILE_CONTENT;
    const sanitized = sanitizeEditableProfileContent(JSON.parse(raw));
    return sanitized ?? DEFAULT_PROFILE_CONTENT;
  } catch {
    return DEFAULT_PROFILE_CONTENT;
  }
}

async function loadStaticSnapshot(): Promise<PortfolioBackupSnapshot | null> {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return null;
  }
  if (cachedStaticSnapshot !== undefined) {
    return cachedStaticSnapshot;
  }
  if (!inflightSnapshotPromise) {
    inflightSnapshotPromise = window
      .fetch('/portfolio-snapshot.json', { cache: 'no-cache' })
      .then(async (res) => {
        if (!res.ok) return null;
        const json = (await res.json()) as unknown;
        const validated = validatePortfolioBackupSnapshot(json);
        return validated.valid ? validated.snapshot : null;
      })
      .catch(() => null)
      .then((result) => {
        cachedStaticSnapshot = result;
        inflightSnapshotPromise = null;
        return result;
      });
  }
  return inflightSnapshotPromise;
}

function applySequentialOrder<T extends { id: string; sortOrder?: number }>(
  items: T[],
  orderedIds: string[]
): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered: T[] = [];
  for (const id of orderedIds) {
    const found = byId.get(id);
    if (found) {
      ordered.push(found);
      byId.delete(id);
    }
  }
  for (const leftover of byId.values()) {
    ordered.push(leftover);
  }
  return ordered.map((item, idx) => ({ ...item, sortOrder: idx }));
}

async function readSettingRecord<T extends { id: string }>(
  id: string
): Promise<T | null> {
  const items = await readStoreItems<T & { createdAt?: string; sortOrder?: number }>(
    'settings'
  );
  return items.find((item) => item.id === id) ?? null;
}

async function upsertSettingRecord<T extends { id: string }>(
  record: T
): Promise<void> {
  const existing = await readStoreItems<{ id: string; createdAt?: string; sortOrder?: number }>(
    'settings'
  );
  const filtered = existing.filter((item) => item.id !== record.id);
  await writeStoreItems('settings', [...filtered, record]);
}

async function removeSettingRecord(id: string): Promise<void> {
  const existing = await readStoreItems<{ id: string; createdAt?: string; sortOrder?: number }>(
    'settings'
  );
  await writeStoreItems(
    'settings',
    existing.filter((item) => item.id !== id)
  );
}

// ---------------------------------------------------------------------------
// Firestore Helpers (Auth-gated admin mutations & draft-safe public reads)
// ---------------------------------------------------------------------------
async function canReadDrafts(): Promise<boolean> {
  await waitForAuthReady();
  return isAuthorizedAdminUser(auth.currentUser);
}

async function requireCloudAdmin(): Promise<void> {
  const user = auth.currentUser ?? (await waitForAuthReady());
  if (!user) {
    throw new Error('Please sign in with your authorized Google account.');
  }
  const allowed = await isAuthorizedAdminUser(user);
  if (!allowed) {
    throw new Error(
      `Account ${user.email ?? 'unknown'} is not authorized for admin edits.`
    );
  }
}

async function readCloudCollection<
  T extends { id: string; createdAt?: string; sortOrder?: number },
>(collectionName: string, includeDrafts: boolean): Promise<T[]> {
  try {
    const constraints: QueryConstraint[] = [];
    if (!includeDrafts) {
      constraints.push(where('published', '==', true));
    }
    constraints.push(limit(FIRESTORE_LIST_LIMIT));
    const q = query(collection(db, collectionName), ...constraints);
    const snap = await getDocs(q);
    const items = snap.docs.map((d) =>
      stripServerTimestamps({ ...(d.data() as Record<string, unknown>), id: d.id })
    ) as unknown as T[];
    return sortCmsRecords(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

async function readProjectMediaUrl(mediaId: string): Promise<string | null> {
  const path = `media/${mediaId}`;
  try {
    const snap = await getDoc(doc(db, 'media', mediaId));
    if (!snap.exists()) return null;
    const data = snap.data() as { dataUrl?: unknown };
    return typeof data.dataUrl === 'string' ? data.dataUrl : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function hydrateProjectImagesFromCloud(
  projects: TechProjectItem[]
): Promise<TechProjectItem[]> {
  const mediaCache = new Map<string, string | null>();
  const neededIds = new Set<string>();
  for (const project of projects) {
    for (const img of project.images ?? []) {
      const mediaId = getMediaIdFromUrl(img.imageUrl);
      if (mediaId) neededIds.add(mediaId);
    }
  }
  await Promise.all(
    [...neededIds].map(async (mediaId) => {
      const dataUrl = await readProjectMediaUrl(mediaId);
      mediaCache.set(mediaId, dataUrl);
    })
  );
  return projects.map((project) => ({
    ...project,
    images: (project.images ?? []).map((img) => {
      const mediaId = getMediaIdFromUrl(img.imageUrl);
      if (!mediaId) return img;
      const resolved = mediaCache.get(mediaId);
      return resolved ? { ...img, imageUrl: resolved } : img;
    }),
  }));
}

async function persistProjectWithMedia(
  project: TechProjectItem,
  isCreate: boolean,
  previousImages: TechProjectImage[] = []
): Promise<void> {
  const projectId = sanitizeFirestoreId(project.id);
  const nowIso = new Date().toISOString();
  const published = Boolean(project.published);

  const nextMediaIds = new Set<string>();
  const storedImages: TechProjectImage[] = [];

  for (const img of project.images ?? []) {
    const imageId = sanitizeFirestoreId(img.id);
    if (img.imageUrl.startsWith('data:image/')) {
      const mediaId = buildMediaId(projectId, imageId);
      nextMediaIds.add(mediaId);
      const mediaPath = `media/${mediaId}`;
      const mediaRef = doc(db, 'media', mediaId);
      try {
        const existingMedia = await getDoc(mediaRef);
        const mediaPayload = stripUndefinedDeep({
          id: mediaId,
          projectId,
          dataUrl: img.imageUrl,
          byteSize: img.byteSize,
          format: img.format,
          published,
          updatedAt: nowIso,
          serverCreatedAt: existingMedia.exists()
            ? existingMedia.data().serverCreatedAt
            : serverTimestamp(),
          serverUpdatedAt: serverTimestamp(),
        });
        await setDoc(mediaRef, mediaPayload);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, mediaPath);
      }
      storedImages.push(
        stripUndefinedDeep({
          ...img,
          id: imageId,
          imageUrl: `${MEDIA_REF_PREFIX}${mediaId}`,
        })
      );
    } else {
      const existingMediaId = getMediaIdFromUrl(img.imageUrl);
      if (existingMediaId) {
        nextMediaIds.add(existingMediaId);
      }
      storedImages.push(
        stripUndefinedDeep({
          ...img,
          id: imageId,
        })
      );
    }
  }

  // Delete orphaned media docs from removed images
  for (const prev of previousImages) {
    const prevMediaId = buildMediaId(projectId, sanitizeFirestoreId(prev.id));
    if (!nextMediaIds.has(prevMediaId)) {
      try {
        await deleteDoc(doc(db, 'media', prevMediaId));
      } catch {
        // Ignore cleanup failure for non-existent media doc
      }
    }
  }

  const projectRef = doc(db, 'projects', projectId);
  const projectPath = `projects/${projectId}`;
  try {
    const existingDoc = isCreate ? null : await getDoc(projectRef);
    const payload = stripUndefinedDeep({
      ...project,
      id: projectId,
      images: storedImages,
      published,
      serverCreatedAt:
        existingDoc && existingDoc.exists()
          ? existingDoc.data().serverCreatedAt
          : serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    });
    if (existingDoc && existingDoc.exists()) {
      const updatePayload: Record<string, unknown> = { ...payload };
      delete updatePayload.id;
      delete updatePayload.createdAt;
      delete updatePayload.serverCreatedAt;
      await updateDoc(projectRef, updatePayload);
    } else {
      await setDoc(projectRef, payload);
    }
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      isCreate ? OperationType.CREATE : OperationType.UPDATE,
      projectPath
    );
  }
}

async function deleteProjectMediaDocs(project: TechProjectItem): Promise<void> {
  const projectId = sanitizeFirestoreId(project.id);
  for (const img of project.images ?? []) {
    const mediaId =
      getMediaIdFromUrl(img.imageUrl) ??
      buildMediaId(projectId, sanitizeFirestoreId(img.id));
    try {
      await deleteDoc(doc(db, 'media', mediaId));
    } catch {
      // Ignore missing media doc during cleanup
    }
  }
}

async function persistSequentialOrder(
  collectionName: string,
  orderedIds: string[]
): Promise<void> {
  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();
  orderedIds.forEach((id, idx) => {
    batch.update(doc(db, collectionName, id), {
      sortOrder: idx,
      updatedAt: nowIso,
      serverUpdatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, collectionName);
  }
}

async function readSettingDoc<T>(docId: string): Promise<T | null> {
  const path = `settings/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'settings', docId));
    if (!snap.exists()) return null;
    return stripServerTimestamps(
      snap.data() as Record<string, unknown>
    ) as unknown as T;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function writeDisplayPictureToCloud(
  next: DisplayPictureItem
): Promise<void> {
  const path = 'settings/displayPicture';
  try {
    await setDoc(
      doc(db, 'settings', 'displayPicture'),
      stripUndefinedDeep({
        ...next,
        id: DISPLAY_PICTURE_ID,
        serverUpdatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      OperationType.WRITE,
      path
    );
  }
}

async function writeProfileContentToCloud(
  next: EditableProfileContent
): Promise<void> {
  const path = 'settings/profileContent';
  try {
    await setDoc(
      doc(db, 'settings', 'profileContent'),
      stripUndefinedDeep({
        ...next,
        id: PROFILE_CONTENT_ID,
        serverUpdatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      OperationType.WRITE,
      path
    );
  }
}

async function writeCustomCvToCloud(item: CustomCvItem): Promise<void> {
  const chunks = splitStringIntoChunks(item.dataUrl, CV_CHUNK_SIZE);
  if (chunks.length === 0 || chunks.length > MAX_CV_CHUNKS) {
    throw new Error('Custom CV PDF exceeds the maximum allowed cloud size (4 MB).');
  }

  const prevMeta = await readSettingDoc<{ chunkCount?: number }>('customCv');
  const prevCount =
    typeof prevMeta?.chunkCount === 'number' ? prevMeta.chunkCount : 0;

  try {
    const batch = writeBatch(db);
    chunks.forEach((chunkData, index) => {
      batch.set(doc(db, 'cvChunks', `cv_chunk_${index}`), {
        index,
        data: chunkData,
        updatedAt: item.updatedAt,
        serverUpdatedAt: serverTimestamp(),
      });
    });
    for (let i = chunks.length; i < prevCount; i += 1) {
      batch.delete(doc(db, 'cvChunks', `cv_chunk_${i}`));
    }
    batch.set(doc(db, 'settings', 'customCv'), {
      id: CUSTOM_CV_ID,
      fileName: item.fileName,
      byteSize: item.byteSize,
      chunkCount: chunks.length,
      updatedAt: item.updatedAt,
      serverUpdatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      OperationType.WRITE,
      'settings/customCv'
    );
  }
}

// ---------------------------------------------------------------------------
// Public Portfolio Fetchers (Firestore Cloud -> Static Snapshot fallback)
// ---------------------------------------------------------------------------
export async function fetchDesigns(): Promise<GraphicDesignPiece[]> {
  const includeDrafts = await canReadDrafts();
  const cloud = await readCloudCollection<GraphicDesignPiece>(
    'designs',
    includeDrafts
  );
  if (cloud.length > 0) return cloud;
  const snapshot = await loadStaticSnapshot();
  return snapshot?.designs ?? [];
}

export async function fetchCertificates(): Promise<CertificateItem[]> {
  const includeDrafts = await canReadDrafts();
  const cloud = await readCloudCollection<CertificateItem>(
    'certificates',
    includeDrafts
  );
  if (cloud.length > 0) return cloud;
  const snapshot = await loadStaticSnapshot();
  return snapshot?.certificates ?? [];
}

export async function fetchProjects(): Promise<TechProjectItem[]> {
  const includeDrafts = await canReadDrafts();
  const cloud = await readCloudCollection<TechProjectItem>(
    'projects',
    includeDrafts
  );
  if (cloud.length > 0) {
    const hydrated = await hydrateProjectImagesFromCloud(cloud);
    return reindexProjects(hydrated);
  }
  const snapshot = await loadStaticSnapshot();
  return reindexProjects(snapshot?.projects ?? []);
}

export async function fetchJournalEntries(): Promise<JournalEntry[]> {
  const includeDrafts = await canReadDrafts();
  const cloud = await readCloudCollection<JournalEntry>(
    'journal',
    includeDrafts
  );
  if (cloud.length > 0) {
    const hasExplicitOrder = cloud.some(
      (item) => typeof item.sortOrder === 'number'
    );
    return hasExplicitOrder ? cloud : [...cloud].reverse();
  }
  const snapshot = await loadStaticSnapshot();
  const snapJournal = snapshot?.journal ?? [];
  const hasExplicitOrder = snapJournal.some(
    (item) => typeof item.sortOrder === 'number'
  );
  return hasExplicitOrder ? snapJournal : [...snapJournal].reverse();
}

export async function fetchDisplayPicture(): Promise<DisplayPictureItem | null> {
  const cloud = await readSettingDoc<DisplayPictureItem>('displayPicture');
  if (cloud && cloud.imageUrl) {
    writeDisplayPictureHint(true);
    writeCachedDisplayPicture(cloud);
    return cloud;
  }
  const snapshot = await loadStaticSnapshot();
  const snapDp = snapshot?.displayPicture ?? null;
  writeDisplayPictureHint(Boolean(snapDp?.imageUrl));
  writeCachedDisplayPicture(snapDp);
  return snapDp;
}

export async function fetchCustomCv(): Promise<CustomCvItem | null> {
  const meta = await readSettingDoc<{
    id: 'custom-cv';
    fileName: string;
    byteSize: number;
    chunkCount: number;
    updatedAt: string;
  }>('customCv');
  if (meta && meta.chunkCount > 0) {
    const chunkPromises = Array.from({ length: meta.chunkCount }, (_, idx) =>
      getDoc(doc(db, 'cvChunks', `cv_chunk_${idx}`))
    );
    try {
      const snaps = await Promise.all(chunkPromises);
      const chunks = snaps.map((snap) => {
        if (!snap.exists()) return '';
        const d = snap.data() as { data?: unknown };
        return typeof d.data === 'string' ? d.data : '';
      });
      if (chunks.every((c) => c.length > 0)) {
        return {
          id: CUSTOM_CV_ID,
          fileName: meta.fileName,
          byteSize: meta.byteSize,
          dataUrl: joinStringChunks(chunks),
          updatedAt: meta.updatedAt,
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'cvChunks');
    }
  }
  const snapshot = await loadStaticSnapshot();
  return snapshot?.customCv ?? null;
}

export async function fetchProfileContent(): Promise<EditableProfileContent> {
  const cloud = await readSettingDoc<EditableProfileContent>('profileContent');
  if (cloud) {
    const clean = sanitizeEditableProfileContent(cloud);
    if (clean) {
      writeCachedProfileContent(clean);
      return clean;
    }
  }
  const snapshot = await loadStaticSnapshot();
  if (snapshot?.profileContent) {
    const clean = sanitizeEditableProfileContent(snapshot.profileContent);
    if (clean) {
      writeCachedProfileContent(clean);
      return clean;
    }
  }
  return DEFAULT_PROFILE_CONTENT;
}

// ---------------------------------------------------------------------------
// Firebase Google Auth Session Management
// ---------------------------------------------------------------------------
export async function fetchAdminSession(): Promise<AdminSessionState> {
  const user = await waitForAuthReady();
  if (!user) {
    return {
      authenticated: false,
      needsSetup: false,
      adminEmail: ADMIN_EMAIL_DISPLAY,
      isUnauthorized: false,
      signedInEmail: null,
      uid: null,
    };
  }
  const authorized = await isAuthorizedAdminUser(user);
  return {
    authenticated: authorized,
    needsSetup: false,
    adminEmail: authorized ? (user.email ?? ADMIN_EMAIL_DISPLAY) : ADMIN_EMAIL_DISPLAY,
    isUnauthorized: !authorized,
    signedInEmail: user.email,
    uid: user.uid,
  };
}

export async function loginAdminWithGoogle(): Promise<AdminSessionState> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  const authorized = await isAuthorizedAdminUser(user);
  return {
    authenticated: authorized,
    needsSetup: false,
    adminEmail: authorized ? (user.email ?? ADMIN_EMAIL_DISPLAY) : ADMIN_EMAIL_DISPLAY,
    isUnauthorized: !authorized,
    signedInEmail: user.email,
    uid: user.uid,
  };
}

export async function logoutAdmin(): Promise<void> {
  await signOut(auth);
  writeSessionUnlocked(false);
}

// Legacy local-passcode helpers preserved purely so existing unit tests stay compatible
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
    throw new Error('Use Sign in with Google to access the cloud admin studio.');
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

export async function changeAdminPasscode(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): Promise<void> {
  requireStudioSession();
  const stored = readStoredPasscode();
  if (!stored) {
    throw new Error('No existing passcode configured.');
  }
  const isCurrentValid = await verifyPasscode(currentPassword.trim(), stored);
  if (!isCurrentValid) {
    throw new Error('Current passcode is incorrect.');
  }
  const strengthError = validateAdminPasswordStrength(newPassword);
  if (strengthError) {
    throw new Error(strengthError);
  }
  if (newPassword.trim() !== confirmPassword.trim()) {
    throw new Error('New passcodes do not match.');
  }
  const nextRecord = await hashPasscode(newPassword.trim());
  writeStoredPasscode(nextRecord);
}

// ---------------------------------------------------------------------------
// Cloud Content Mutations (Firestore)
// ---------------------------------------------------------------------------
export async function createAdminDesign(
  payload: SaveDesignPayload
): Promise<GraphicDesignPiece> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<GraphicDesignPiece>('designs', true);
  const created = buildDesignRecord(payload);
  const record: GraphicDesignPiece = {
    ...created,
    id: sanitizeFirestoreId(created.id),
    sortOrder: existing.length,
  };
  const path = `designs/${record.id}`;
  try {
    await setDoc(
      doc(db, 'designs', record.id),
      stripUndefinedDeep({
        ...record,
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      OperationType.CREATE,
      path
    );
  }
  return record;
}

export async function updateAdminDesign(
  id: string,
  payload: SaveDesignPayload
): Promise<GraphicDesignPiece> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<GraphicDesignPiece>('designs', true);
  const target = existing.find((item) => item.id === id);
  if (!target) {
    throw new Error('Design project not found.');
  }
  const updated = buildUpdatedDesignRecord(target, payload);
  const path = `designs/${id}`;
  try {
    const updatePayload = stripUndefinedDeep({
      ...updated,
      serverUpdatedAt: serverTimestamp(),
    }) as Record<string, unknown>;
    delete updatePayload.id;
    delete updatePayload.createdAt;
    await updateDoc(doc(db, 'designs', id), updatePayload);
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      OperationType.UPDATE,
      path
    );
  }
  return updated;
}

export async function deleteAdminDesign(id: string): Promise<void> {
  await requireCloudAdmin();
  const path = `designs/${id}`;
  try {
    await deleteDoc(doc(db, 'designs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderAdminDesigns(
  orderedIds: string[]
): Promise<GraphicDesignPiece[]> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<GraphicDesignPiece>('designs', true);
  const next = applySequentialOrder(existing, orderedIds);
  await persistSequentialOrder(
    'designs',
    next.map((i) => i.id)
  );
  return next;
}

export async function createAdminCertificate(
  payload: SaveCertificatePayload
): Promise<CertificateItem> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<CertificateItem>(
    'certificates',
    true
  );
  const created = buildCertificateRecord(payload);
  const record: CertificateItem = {
    ...created,
    id: sanitizeFirestoreId(created.id),
    sortOrder: existing.length,
  };
  const path = `certificates/${record.id}`;
  try {
    await setDoc(
      doc(db, 'certificates', record.id),
      stripUndefinedDeep({
        ...record,
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      OperationType.CREATE,
      path
    );
  }
  return record;
}

export async function updateAdminCertificate(
  id: string,
  payload: SaveCertificatePayload
): Promise<CertificateItem> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<CertificateItem>(
    'certificates',
    true
  );
  const target = existing.find((item) => item.id === id);
  if (!target) {
    throw new Error('Certificate not found.');
  }
  const updated = buildUpdatedCertificateRecord(target, payload);
  const path = `certificates/${id}`;
  try {
    const updatePayload = stripUndefinedDeep({
      ...updated,
      serverUpdatedAt: serverTimestamp(),
    }) as Record<string, unknown>;
    delete updatePayload.id;
    delete updatePayload.createdAt;
    await updateDoc(doc(db, 'certificates', id), updatePayload);
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      OperationType.UPDATE,
      path
    );
  }
  return updated;
}

export async function deleteAdminCertificate(id: string): Promise<void> {
  await requireCloudAdmin();
  const path = `certificates/${id}`;
  try {
    await deleteDoc(doc(db, 'certificates', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderAdminCertificates(
  orderedIds: string[]
): Promise<CertificateItem[]> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<CertificateItem>(
    'certificates',
    true
  );
  const next = applySequentialOrder(existing, orderedIds);
  await persistSequentialOrder(
    'certificates',
    next.map((i) => i.id)
  );
  return next;
}

export async function createAdminProject(
  payload: SaveProjectPayload
): Promise<TechProjectItem> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<TechProjectItem>('projects', true);
  const created = buildProjectRecord(payload, existing);
  const record: TechProjectItem = {
    ...created,
    id: sanitizeFirestoreId(created.id),
    sortOrder: existing.length,
    index: String(existing.length + 1).padStart(2, '0'),
  };
  await persistProjectWithMedia(record, true, []);
  return record;
}

export async function updateAdminProject(
  id: string,
  payload: SaveProjectPayload
): Promise<TechProjectItem> {
  await requireCloudAdmin();
  const existingMeta = await readCloudCollection<TechProjectItem>(
    'projects',
    true
  );
  const targetMeta = existingMeta.find((item) => item.id === id);
  if (!targetMeta) {
    throw new Error('Tech project not found.');
  }
  const [hydratedTarget] = await hydrateProjectImagesFromCloud([targetMeta]);
  const updated = buildUpdatedProjectRecord(
    hydratedTarget,
    payload,
    existingMeta
  );
  await persistProjectWithMedia(updated, false, targetMeta.images ?? []);
  return updated;
}

export async function deleteAdminProject(id: string): Promise<void> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<TechProjectItem>('projects', true);
  const target = existing.find((item) => item.id === id);
  if (target) {
    await deleteProjectMediaDocs(target);
  }
  try {
    await deleteDoc(doc(db, 'projects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${id}`);
  }
}

export async function reorderAdminProjects(
  orderedIds: string[]
): Promise<TechProjectItem[]> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<TechProjectItem>('projects', true);
  const next = reindexProjects(applySequentialOrder(existing, orderedIds));
  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();
  next.forEach((item, idx) => {
    batch.update(doc(db, 'projects', item.id), {
      sortOrder: idx,
      index: item.index,
      updatedAt: nowIso,
      serverUpdatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'projects');
  }
  return hydrateProjectImagesFromCloud(next);
}

export async function createAdminJournalEntry(
  payload: SaveJournalPayload
): Promise<JournalEntry> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<JournalEntry>('journal', true);
  const created = buildJournalRecord(payload, existing);
  const record: JournalEntry = {
    ...created,
    id: sanitizeFirestoreId(created.id),
    sortOrder: 0,
  };
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'journal', record.id),
    stripUndefinedDeep({
      ...record,
      serverCreatedAt: serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    })
  );
  const nowIso = new Date().toISOString();
  existing.forEach((item, idx) => {
    batch.update(doc(db, 'journal', item.id), {
      sortOrder: idx + 1,
      updatedAt: nowIso,
      serverUpdatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      OperationType.CREATE,
      `journal/${record.id}`
    );
  }
  return record;
}

export async function updateAdminJournalEntry(
  id: string,
  payload: SaveJournalPayload
): Promise<JournalEntry> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<JournalEntry>('journal', true);
  const target = existing.find((item) => item.id === id);
  if (!target) {
    throw new Error('Journal article not found.');
  }
  const updated = buildUpdatedJournalRecord(target, payload, existing);
  try {
    const updatePayload = stripUndefinedDeep({
      ...updated,
      serverUpdatedAt: serverTimestamp(),
    }) as Record<string, unknown>;
    delete updatePayload.id;
    delete updatePayload.createdAt;
    await updateDoc(doc(db, 'journal', id), updatePayload);
  } catch (error) {
    handleFirestoreError(
      isFirestoreQuotaOrSizeError(error),
      OperationType.UPDATE,
      `journal/${id}`
    );
  }
  return updated;
}

export async function deleteAdminJournalEntry(id: string): Promise<void> {
  await requireCloudAdmin();
  try {
    await deleteDoc(doc(db, 'journal', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `journal/${id}`);
  }
}

export async function reorderAdminJournalEntries(
  orderedIds: string[]
): Promise<JournalEntry[]> {
  await requireCloudAdmin();
  const existing = await readCloudCollection<JournalEntry>('journal', true);
  const next = applySequentialOrder(existing, orderedIds);
  await persistSequentialOrder(
    'journal',
    next.map((i) => i.id)
  );
  return next;
}

export async function saveAdminDisplayPicture(
  payload: SaveDisplayPicturePayload
): Promise<DisplayPictureItem> {
  await requireCloudAdmin();
  const existing = await readSettingDoc<DisplayPictureItem>('displayPicture');
  const next = buildDisplayPictureRecord(payload, existing);
  await writeDisplayPictureToCloud(next);
  writeDisplayPictureHint(true);
  writeCachedDisplayPicture(next);
  return next;
}

export async function deleteAdminDisplayPicture(): Promise<void> {
  await requireCloudAdmin();
  try {
    await deleteDoc(doc(db, 'settings', 'displayPicture'));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      'settings/displayPicture'
    );
  }
  writeDisplayPictureHint(false);
  writeCachedDisplayPicture(null);
}

export async function saveAdminCustomCv(
  payload: SaveCustomCvPayload
): Promise<CustomCvItem> {
  await requireCloudAdmin();
  const next = buildCustomCvRecord(payload);
  await writeCustomCvToCloud(next);
  return next;
}

export async function deleteAdminCustomCv(): Promise<void> {
  await requireCloudAdmin();
  const prevMeta = await readSettingDoc<{ chunkCount?: number }>('customCv');
  const prevCount =
    typeof prevMeta?.chunkCount === 'number' ? prevMeta.chunkCount : 0;
  const batch = writeBatch(db);
  for (let i = 0; i < prevCount; i += 1) {
    batch.delete(doc(db, 'cvChunks', `cv_chunk_${i}`));
  }
  batch.delete(doc(db, 'settings', 'customCv'));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'settings/customCv');
  }
}

export async function saveAdminProfileContent(
  input: Omit<EditableProfileContent, 'id' | 'updatedAt'>
): Promise<EditableProfileContent> {
  await requireCloudAdmin();
  const candidate: EditableProfileContent = {
    ...input,
    id: PROFILE_CONTENT_ID,
    updatedAt: new Date().toISOString(),
  };
  const sanitized = sanitizeEditableProfileContent(candidate);
  if (!sanitized) {
    throw new Error(
      'Please provide a valid Hero headline, bio description, and email address.'
    );
  }
  await writeProfileContentToCloud(sanitized);
  writeCachedProfileContent(sanitized);
  return sanitized;
}

export async function resetAdminProfileContent(): Promise<EditableProfileContent> {
  await requireCloudAdmin();
  try {
    await deleteDoc(doc(db, 'settings', 'profileContent'));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      'settings/profileContent'
    );
  }
  writeCachedProfileContent(null);
  return DEFAULT_PROFILE_CONTENT;
}

// ---------------------------------------------------------------------------
// Legacy Browser IndexedDB -> Firestore Cloud Migration
// ---------------------------------------------------------------------------
export async function getLocalLegacyMigrationCounts(): Promise<LegacyLocalCounts> {
  if (!hasIndexedDb()) {
    return {
      designs: 0,
      certificates: 0,
      projects: 0,
      journal: 0,
      hasDisplayPicture: false,
      hasCustomCv: false,
      hasProfileContent: false,
      total: 0,
    };
  }
  const [designs, certificates, projects, journal, settings] =
    await Promise.all([
      readStoreItems<GraphicDesignPiece>('designs'),
      readStoreItems<CertificateItem>('certificates'),
      readStoreItems<TechProjectItem>('projects'),
      readStoreItems<JournalEntry>('journal'),
      readStoreItems<{ id: string; createdAt?: string; sortOrder?: number }>(
        'settings'
      ),
    ]);
  const hasDisplayPicture = settings.some((s) => s.id === DISPLAY_PICTURE_ID);
  const hasCustomCv = settings.some((s) => s.id === CUSTOM_CV_ID);
  const hasProfileContent = settings.some((s) => s.id === PROFILE_CONTENT_ID);
  const total =
    designs.length +
    certificates.length +
    projects.length +
    journal.length +
    (hasDisplayPicture ? 1 : 0) +
    (hasCustomCv ? 1 : 0) +
    (hasProfileContent ? 1 : 0);

  return {
    designs: designs.length,
    certificates: certificates.length,
    projects: projects.length,
    journal: journal.length,
    hasDisplayPicture,
    hasCustomCv,
    hasProfileContent,
    total,
  };
}

export async function migrateLocalBrowserDataToCloud(): Promise<PortfolioBackupSnapshot> {
  await requireCloudAdmin();
  const [designs, certificates, projects, journal, settings] =
    await Promise.all([
      readStoreItems<GraphicDesignPiece>('designs'),
      readStoreItems<CertificateItem>('certificates'),
      readStoreItems<TechProjectItem>('projects'),
      readStoreItems<JournalEntry>('journal'),
      readStoreItems<
        (DisplayPictureItem | CustomCvItem | EditableProfileContent) & {
          createdAt?: string;
          sortOrder?: number;
        }
      >('settings'),
    ]);

  const dp =
    (settings.find((s) => s.id === DISPLAY_PICTURE_ID) as
      | DisplayPictureItem
      | undefined) ?? null;
  const cv =
    (settings.find((s) => s.id === CUSTOM_CV_ID) as
      | CustomCvItem
      | undefined) ?? null;
  const profile =
    (settings.find((s) => s.id === PROFILE_CONTENT_ID) as
      | EditableProfileContent
      | undefined) ?? null;

  const snapshot: PortfolioBackupSnapshot = {
    version: 1,
    exportedAt: new Date().toISOString(),
    designs,
    certificates,
    projects,
    journal,
    displayPicture: dp,
    customCv: cv,
    profileContent: profile,
  };

  const imported = await importFullPortfolioBackup(snapshot);

  // Clear migrated legacy stores cleanly so the banner does not repeat
  await Promise.all([
    writeStoreItems('designs', []),
    writeStoreItems('certificates', []),
    writeStoreItems('projects', []),
    writeStoreItems('journal', []),
    writeStoreItems('settings', []),
  ]);

  return imported;
}

// ---------------------------------------------------------------------------
// Portable Backup Export / Import (Firestore Cloud <-> JSON)
// ---------------------------------------------------------------------------
export async function exportFullPortfolioBackup(): Promise<PortfolioBackupSnapshot> {
  await requireCloudAdmin();
  const [
    designs,
    certificates,
    projects,
    journal,
    displayPicture,
    customCv,
    profileContent,
  ] = await Promise.all([
    fetchDesigns(),
    fetchCertificates(),
    fetchProjects(),
    fetchJournalEntries(),
    fetchDisplayPicture(),
    fetchCustomCv(),
    fetchProfileContent(),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    designs,
    certificates,
    projects: reindexProjects(projects),
    journal,
    displayPicture,
    customCv,
    profileContent,
  };
}

export async function importFullPortfolioBackup(
  snapshot: PortfolioBackupSnapshot
): Promise<PortfolioBackupSnapshot> {
  await requireCloudAdmin();
  const validated = validatePortfolioBackupSnapshot(snapshot);
  if (!validated.valid) {
    throw new Error(validated.error);
  }
  const clean = validated.snapshot;

  const designs = clean.designs.map((item, idx) => ({
    ...item,
    id: sanitizeFirestoreId(item.id),
    published: item.published ?? true,
    sortOrder: idx,
  }));
  const certificates = clean.certificates.map((item, idx) => ({
    ...item,
    id: sanitizeFirestoreId(item.id),
    published: item.published ?? true,
    sortOrder: idx,
  }));
  const projects = reindexProjects(
    clean.projects.map((item, idx) => ({
      ...item,
      id: sanitizeFirestoreId(item.id),
      published: item.published ?? true,
      sortOrder: idx,
    }))
  );
  const journal = clean.journal.map((item, idx) => ({
    ...item,
    id: sanitizeFirestoreId(item.id),
    published: item.published ?? true,
    sortOrder: idx,
  }));

  for (const d of designs) {
    const ref = doc(db, 'designs', d.id);
    const existingSnap = await getDoc(ref);
    await setDoc(
      ref,
      stripUndefinedDeep({
        ...d,
        serverCreatedAt: existingSnap.exists()
          ? existingSnap.data().serverCreatedAt
          : serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      })
    );
  }
  for (const c of certificates) {
    const ref = doc(db, 'certificates', c.id);
    const existingSnap = await getDoc(ref);
    await setDoc(
      ref,
      stripUndefinedDeep({
        ...c,
        serverCreatedAt: existingSnap.exists()
          ? existingSnap.data().serverCreatedAt
          : serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      })
    );
  }
  for (const p of projects) {
    const ref = doc(db, 'projects', p.id);
    const existingSnap = await getDoc(ref);
    await persistProjectWithMedia(
      p,
      !existingSnap.exists(),
      existingSnap.exists()
        ? ((existingSnap.data().images as TechProjectImage[]) ?? [])
        : []
    );
  }
  for (const j of journal) {
    const ref = doc(db, 'journal', j.id);
    const existingSnap = await getDoc(ref);
    await setDoc(
      ref,
      stripUndefinedDeep({
        ...j,
        serverCreatedAt: existingSnap.exists()
          ? existingSnap.data().serverCreatedAt
          : serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      })
    );
  }

  if (clean.displayPicture) {
    const dp: DisplayPictureItem = {
      ...clean.displayPicture,
      id: DISPLAY_PICTURE_ID,
    };
    await writeDisplayPictureToCloud(dp);
    writeDisplayPictureHint(Boolean(dp.imageUrl));
    writeCachedDisplayPicture(dp);
  }
  if (clean.customCv) {
    await writeCustomCvToCloud({ ...clean.customCv, id: CUSTOM_CV_ID });
  }
  if (clean.profileContent) {
    const profile: EditableProfileContent = {
      ...clean.profileContent,
      id: PROFILE_CONTENT_ID,
    };
    await writeProfileContentToCloud(profile);
    writeCachedProfileContent(profile);
  }

  cachedStaticSnapshot = undefined;

  return {
    version: 1,
    exportedAt: clean.exportedAt ?? new Date().toISOString(),
    designs,
    certificates,
    projects,
    journal,
    displayPicture: clean.displayPicture,
    customCv: clean.customCv,
    profileContent: clean.profileContent ?? null,
  };
}
