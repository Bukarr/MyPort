import type {
  CertificateItem,
  CustomCvItem,
  DirectChannel,
  DisplayPictureItem,
  EditableProfileContent,
  EducationEntry,
  ExperienceEntry,
  GraphicDesignPiece,
  GrowingInterest,
  JournalEntry,
  JournalTopic,
  PortfolioBackupSnapshot,
  TechProjectImage,
  TechProjectItem,
} from '../data/portfolioData';

export const MAX_CV_BYTES = 4 * 1024 * 1024; // 4 MB

const VALID_JOURNAL_TOPICS: ReadonlySet<Exclude<JournalTopic, 'all'>> = new Set([
  'education',
  'software',
  'ai',
  'cloud',
]);

export interface JournalFormValidationInput {
  title: string;
  topic: string;
  publishedLabel: string;
  summary: string;
  content: string;
  externalUrl?: string;
  externalLabel?: string;
}

export interface JournalFormErrors {
  title?: string;
  topic?: string;
  publishedLabel?: string;
  summary?: string;
  content?: string;
  externalUrl?: string;
  externalLabel?: string;
}

export interface CertificateFormValidationInput {
  title: string;
  issuer: string;
  issueDate: string;
  kind: string;
  detail: string;
  credentialUrl?: string;
  hasImage: boolean;
}

export interface CertificateFormErrors {
  image?: string;
  title?: string;
  issuer?: string;
  issueDate?: string;
  kind?: string;
  detail?: string;
  credentialUrl?: string;
}

export interface TechProjectFormValidationInput {
  title: string;
  tagline: string;
  categoryLabel: string;
  role: string;
  overview: string;
  architectureNote?: string;
  liveUrl?: string;
  repoUrl?: string;
}

export interface TechProjectFormErrors {
  title?: string;
  tagline?: string;
  categoryLabel?: string;
  role?: string;
  overview?: string;
  liveUrl?: string;
  repoUrl?: string;
}

export function isValidOptionalHttpUrl(value?: string): boolean {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseParagraphs(raw: string): string[] {
  const normalized = raw.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];
  const blocks = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  if (blocks.length > 1) {
    return blocks.slice(0, 60);
  }
  return normalized
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 60);
}

export function validateJournalFormInput(
  input: JournalFormValidationInput
): { isValid: boolean; errors: JournalFormErrors } {
  const errors: JournalFormErrors = {};

  const title = input.title.trim();
  if (title.length < 3) {
    errors.title = 'Enter an article title (at least 3 characters).';
  } else if (title.length > 160) {
    errors.title = 'Article title must be 160 characters or fewer.';
  }

  if (
    !VALID_JOURNAL_TOPICS.has(
      input.topic.trim() as Exclude<JournalTopic, 'all'>
    )
  ) {
    errors.topic = 'Select a valid journal topic.';
  }

  const publishedLabel = input.publishedLabel.trim();
  if (publishedLabel.length < 2) {
    errors.publishedLabel = 'Enter a publish date or label (e.g. Dec 2026).';
  } else if (publishedLabel.length > 48) {
    errors.publishedLabel = 'Publish label must be 48 characters or fewer.';
  }

  const summary = input.summary.trim();
  if (summary.length < 10) {
    errors.summary = 'Enter a short excerpt (at least 10 characters).';
  } else if (summary.length > 400) {
    errors.summary = 'Excerpt must be 400 characters or fewer.';
  }

  const paragraphs = parseParagraphs(input.content);
  if (paragraphs.length === 0 || input.content.trim().length < 20) {
    errors.content = 'Write at least 20 characters for the article body.';
  }

  if (!isValidOptionalHttpUrl(input.externalUrl)) {
    errors.externalUrl =
      'Enter a valid external URL starting with https:// or http:// (or leave blank).';
  }

  if ((input.externalLabel ?? '').trim().length > 80) {
    errors.externalLabel = 'External link label must be 80 characters or fewer.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  const cleaned = input.trim();
  if (!cleaned || !/^[A-Za-z0-9\-_]+$/.test(cleaned)) {
    return null;
  }
  const paddedLength = cleaned.length + ((4 - (cleaned.length % 4)) % 4);
  const base64 = cleaned
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(paddedLength, '=');
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function encodeJournalSharePayload(entry: JournalEntry): string {
  const minimal = {
    v: 1,
    slug: entry.slug,
    topic: entry.topic,
    topicLabel: entry.topicLabel,
    publishedLabel: entry.publishedLabel,
    title: entry.title,
    summary: entry.summary,
    paragraphs: entry.paragraphs,
    ...(entry.externalUrl ? { externalUrl: entry.externalUrl } : {}),
    ...(entry.externalLabel ? { externalLabel: entry.externalLabel } : {}),
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(minimal));
  return bytesToBase64Url(jsonBytes);
}

export function decodeJournalSharePayload(
  encoded: string
): JournalEntry | null {
  const bytes = base64UrlToBytes(encoded);
  if (!bytes) return null;
  try {
    const raw = JSON.parse(new TextDecoder().decode(bytes)) as Record<
      string,
      unknown
    >;
    if (!raw || typeof raw !== 'object') return null;

    const slug = typeof raw.slug === 'string' ? raw.slug.trim() : '';
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    const topic = typeof raw.topic === 'string' ? raw.topic.trim() : '';
    const topicLabel =
      typeof raw.topicLabel === 'string' ? raw.topicLabel.trim() : '';
    const publishedLabel =
      typeof raw.publishedLabel === 'string' ? raw.publishedLabel.trim() : '';
    const summary = typeof raw.summary === 'string' ? raw.summary.trim() : '';
    const paragraphs = Array.isArray(raw.paragraphs)
      ? raw.paragraphs
          .filter((p): p is string => typeof p === 'string')
          .map((p) => p.trim())
          .filter(Boolean)
          .slice(0, 60)
      : [];

    if (
      !slug ||
      !title ||
      !topicLabel ||
      !publishedLabel ||
      !summary ||
      paragraphs.length === 0 ||
      !VALID_JOURNAL_TOPICS.has(topic as Exclude<JournalTopic, 'all'>)
    ) {
      return null;
    }

    const externalUrlRaw =
      typeof raw.externalUrl === 'string' ? raw.externalUrl.trim() : '';
    const externalUrl =
      externalUrlRaw && isValidOptionalHttpUrl(externalUrlRaw)
        ? externalUrlRaw
        : undefined;
    const externalLabel =
      typeof raw.externalLabel === 'string' && raw.externalLabel.trim()
        ? raw.externalLabel.trim().slice(0, 80)
        : undefined;
    const createdAt =
      typeof raw.createdAt === 'string' && raw.createdAt.trim()
        ? raw.createdAt.trim()
        : new Date().toISOString();
    const updatedAt =
      typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt.trim()
        : createdAt;

    return {
      id: `shared-${slug}`,
      slug: slug.slice(0, 80),
      topic: topic as Exclude<JournalTopic, 'all'>,
      topicLabel: topicLabel.slice(0, 60),
      publishedLabel: publishedLabel.slice(0, 48),
      title: title.slice(0, 160),
      summary: summary.slice(0, 400),
      paragraphs,
      externalUrl,
      externalLabel,
      createdAt,
      updatedAt,
    };
  } catch {
    return null;
  }
}

export function decodeJournalFromHash(hash: string): JournalEntry | null {
  const clean = hash.replace(/^#/, '');
  if (!clean) return null;
  const params = new URLSearchParams(clean);
  const encoded = params.get('post');
  if (!encoded) return null;
  return decodeJournalSharePayload(encoded);
}

export function buildJournalShareUrl(
  entry: JournalEntry,
  origin?: string
): string {
  const baseOrigin =
    origin ??
    (typeof window !== 'undefined' ? window.location.origin : '');
  const encoded = encodeJournalSharePayload(entry);
  return `${baseOrigin}/journal/${encodeURIComponent(entry.slug)}#post=${encoded}`;
}

export function extractJournalSlugFromPath(pathname: string): string | null {
  const match = /^\/journal\/([^/?#]+)\/?$/.exec(pathname);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function validateCertificateFormInput(
  input: CertificateFormValidationInput
): { isValid: boolean; errors: CertificateFormErrors } {
  const errors: CertificateFormErrors = {};

  if (!input.hasImage) {
    errors.image = 'Please upload a certificate image (PNG, JPEG, or WebP).';
  }

  const title = input.title.trim();
  if (title.length < 2) {
    errors.title = 'Enter a certificate title (at least 2 characters).';
  } else if (title.length > 140) {
    errors.title = 'Certificate title must be 140 characters or fewer.';
  }

  const issuer = input.issuer.trim();
  if (issuer.length < 2) {
    errors.issuer = 'Enter the issuing organization (at least 2 characters).';
  } else if (issuer.length > 120) {
    errors.issuer = 'Issuing organization must be 120 characters or fewer.';
  }

  const issueDate = input.issueDate.trim();
  if (issueDate.length < 2) {
    errors.issueDate = 'Enter the issue date or year (e.g. Nov 2025).';
  } else if (issueDate.length > 48) {
    errors.issueDate = 'Issue date must be 48 characters or fewer.';
  }

  if (!input.kind.trim()) {
    errors.kind = 'Please select a credential category.';
  }

  const detail = input.detail.trim();
  if (detail.length < 4) {
    errors.detail = 'Enter a short description (at least 4 characters).';
  } else if (detail.length > 500) {
    errors.detail = 'Description must be 500 characters or fewer.';
  }

  if (!isValidOptionalHttpUrl(input.credentialUrl)) {
    errors.credentialUrl =
      'Enter a valid URL starting with https:// or http:// (or leave blank).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateProjectFormInput(
  input: TechProjectFormValidationInput
): { isValid: boolean; errors: TechProjectFormErrors } {
  const errors: TechProjectFormErrors = {};

  const title = input.title.trim();
  if (title.length < 2) {
    errors.title = 'Enter a project name (at least 2 characters).';
  } else if (title.length > 120) {
    errors.title = 'Project name must be 120 characters or fewer.';
  }

  const tagline = input.tagline.trim();
  if (tagline.length < 4) {
    errors.tagline = 'Enter a short summary headline (at least 4 characters).';
  } else if (tagline.length > 180) {
    errors.tagline = 'Summary headline must be 180 characters or fewer.';
  }

  if (!input.categoryLabel.trim()) {
    errors.categoryLabel = 'Select a project category.';
  }

  const role = input.role.trim();
  if (role.length < 2) {
    errors.role = 'Enter your role on this project.';
  } else if (role.length > 100) {
    errors.role = 'Role must be 100 characters or fewer.';
  }

  const overview = input.overview.trim();
  if (overview.length < 10) {
    errors.overview = 'Enter a project description (at least 10 characters).';
  } else if (overview.length > 1200) {
    errors.overview = 'Description must be 1200 characters or fewer.';
  }

  if (!isValidOptionalHttpUrl(input.liveUrl)) {
    errors.liveUrl = 'Enter a valid Live URL starting with https:// or http://.';
  }

  if (!isValidOptionalHttpUrl(input.repoUrl)) {
    errors.repoUrl =
      'Enter a valid GitHub URL starting with https:// or http://.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function parseTagList(raw: string): string[] {
  return raw
    .split(/[,\n]/)
    .map((entry) => entry.trim())
    .filter((entry, idx, arr) => entry.length > 0 && arr.indexOf(entry) === idx)
    .slice(0, 20);
}

export function parseHighlightList(raw: string): string[] {
  return raw
    .split('\n')
    .map((entry) => entry.replace(/^[-•*]\s*/, '').trim())
    .filter((entry) => entry.length > 0)
    .slice(0, 10);
}

export function normalizeProjectImages<
  T extends { id: string; isPrimary: boolean },
>(images: T[]): T[] {
  if (images.length === 0) return [];
  const primaryIdx = images.findIndex((img) => img.isPrimary);
  const resolvedPrimaryIdx = primaryIdx === -1 ? 0 : primaryIdx;
  return images.map((img, idx) => ({
    ...img,
    isPrimary: idx === resolvedPrimaryIdx,
  }));
}

export function setPrimaryProjectImage<
  T extends { id: string; isPrimary: boolean },
>(images: T[], targetId: string): T[] {
  if (images.length === 0) return [];
  const hasMatch = images.some((img) => img.id === targetId);
  if (!hasMatch) return normalizeProjectImages(images);
  return images.map((img) => ({
    ...img,
    isPrimary: img.id === targetId,
  }));
}

export function reorderProjectImages<T>(
  images: T[],
  index: number,
  direction: -1 | 1
): T[] {
  const targetIndex = index + direction;
  if (
    index < 0 ||
    index >= images.length ||
    targetIndex < 0 ||
    targetIndex >= images.length
  ) {
    return images;
  }
  const copy = [...images];
  const [moved] = copy.splice(index, 1);
  copy.splice(targetIndex, 0, moved);
  return copy;
}

export function removeProjectImageById<
  T extends { id: string; isPrimary: boolean },
>(images: T[], targetId: string): T[] {
  const filtered = images.filter((img) => img.id !== targetId);
  return normalizeProjectImages(filtered);
}

export function getPrimaryProjectImage(
  images: TechProjectImage[]
): TechProjectImage | null {
  if (!images || images.length === 0) return null;
  return images.find((img) => img.isPrimary) ?? images[0];
}

export function mergeItemOnCreate<T>(current: T[], created: T): T[] {
  return [...current, created];
}

export function mergeItemOnUpdate<T extends { id: string }>(
  current: T[],
  updated: T
): T[] {
  return current.map((item) => (item.id === updated.id ? updated : item));
}

export function removeItemById<T extends { id: string }>(
  current: T[],
  deletedId: string
): T[] {
  return current.filter((item) => item.id !== deletedId);
}

export function validateAdminPasswordStrength(password: string): string | null {
  const trimmed = password.trim();
  if (trimmed.length < 8) {
    return 'Administrator password must be at least 8 characters.';
  }
  if (trimmed.length > 128) {
    return 'Administrator password must be 128 characters or fewer.';
  }
  return null;
}

export function isValidPdfDataUrl(value: string | undefined): boolean {
  if (typeof value !== 'string') return false;
  return /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/i.test(value.trim());
}

export function reorderListItems<T>(
  items: T[],
  index: number,
  direction: -1 | 1
): T[] {
  const targetIndex = index + direction;
  if (
    index < 0 ||
    index >= items.length ||
    targetIndex < 0 ||
    targetIndex >= items.length
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function buildProjectShareUrl(slug: string, origin?: string): string {
  const baseOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  const cleanSlug = encodeURIComponent(slug.trim());
  return `${baseOrigin}/?project=${cleanSlug}#projects`;
}

export function buildDesignShareUrl(id: string, origin?: string): string {
  const baseOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  const cleanId = encodeURIComponent(id.trim());
  return `${baseOrigin}/?design=${cleanId}#design`;
}

export function extractShareParams(search: string): {
  projectSlug: string | null;
  designId: string | null;
} {
  try {
    const params = new URLSearchParams(search);
    const projectSlug = params.get('project')?.trim() || null;
    const designId = params.get('design')?.trim() || null;
    return { projectSlug, designId };
  } catch {
    return { projectSlug: null, designId: null };
  }
}

export function validatePortfolioBackupSnapshot(
  raw: unknown
):
  | { valid: true; snapshot: PortfolioBackupSnapshot }
  | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      error: 'Invalid backup file. Expected a JSON object.',
    };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) {
    return {
      valid: false,
      error: 'Unsupported backup version. Expected version 1.',
    };
  }

  const arrayKeys = ['designs', 'certificates', 'projects', 'journal'] as const;
  for (const key of arrayKeys) {
    if (!Array.isArray(obj[key])) {
      return {
        valid: false,
        error: `Backup file is missing a valid "${key}" list.`,
      };
    }
  }

  const designs = (obj.designs as unknown[]).filter(
    (item): item is GraphicDesignPiece =>
      Boolean(
        item &&
          typeof item === 'object' &&
          typeof (item as GraphicDesignPiece).id === 'string' &&
          typeof (item as GraphicDesignPiece).title === 'string' &&
          typeof (item as GraphicDesignPiece).imageUrl === 'string'
      )
  );

  const certificates = (obj.certificates as unknown[]).filter(
    (item): item is CertificateItem =>
      Boolean(
        item &&
          typeof item === 'object' &&
          typeof (item as CertificateItem).id === 'string' &&
          typeof (item as CertificateItem).title === 'string' &&
          typeof (item as CertificateItem).imageUrl === 'string'
      )
  );

  const projects = (obj.projects as unknown[]).filter(
    (item): item is TechProjectItem =>
      Boolean(
        item &&
          typeof item === 'object' &&
          typeof (item as TechProjectItem).id === 'string' &&
          typeof (item as TechProjectItem).slug === 'string' &&
          typeof (item as TechProjectItem).title === 'string' &&
          Array.isArray((item as TechProjectItem).images)
      )
  );

  const journal = (obj.journal as unknown[]).filter(
    (item): item is JournalEntry =>
      Boolean(
        item &&
          typeof item === 'object' &&
          typeof (item as JournalEntry).id === 'string' &&
          typeof (item as JournalEntry).slug === 'string' &&
          typeof (item as JournalEntry).title === 'string' &&
          Array.isArray((item as JournalEntry).paragraphs)
      )
  );

  const dpRaw = obj.displayPicture;
  const displayPicture =
    dpRaw &&
    typeof dpRaw === 'object' &&
    typeof (dpRaw as DisplayPictureItem).imageUrl === 'string' &&
    (dpRaw as DisplayPictureItem).imageUrl.trim().length > 0
      ? {
          ...(dpRaw as DisplayPictureItem),
          id: 'hero-display-picture' as const,
        }
      : null;

  const cvRaw = obj.customCv;
  const customCv =
    cvRaw &&
    typeof cvRaw === 'object' &&
    typeof (cvRaw as CustomCvItem).fileName === 'string' &&
    isValidPdfDataUrl((cvRaw as CustomCvItem).dataUrl)
      ? {
          ...(cvRaw as CustomCvItem),
          id: 'custom-cv' as const,
        }
      : null;

  const exportedAt =
    typeof obj.exportedAt === 'string' && obj.exportedAt.trim()
      ? obj.exportedAt.trim()
      : null;

  const profileContent = sanitizeEditableProfileContent(obj.profileContent);

  return {
    valid: true,
    snapshot: {
      version: 1,
      exportedAt,
      designs,
      certificates,
      projects,
      journal,
      displayPicture,
      customCv,
      profileContent,
    },
  };
}

export function filterPublishedItems<T extends { published?: boolean }>(
  items: T[]
): T[] {
  return items.filter((item) => item.published !== false);
}

export function isSafeContactHref(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)) return true;
  if (/^tel:\+?[0-9\s()-]{6,24}$/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeEditableProfileContent(
  raw: unknown
): EditableProfileContent | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const str = (key: string, fallback = '') =>
    typeof obj[key] === 'string' ? (obj[key] as string).trim() : fallback;

  const headline = str('headline');
  const heroDescription = str('heroDescription');
  const email = str('email');
  if (!headline || !heroDescription || !email) {
    return null;
  }

  const aboutParagraphs = Array.isArray(obj.aboutParagraphs)
    ? (obj.aboutParagraphs as unknown[])
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .map((p) => p.trim())
    : [];

  const seenStack = new Set<string>();
  const techStack = Array.isArray(obj.techStack)
    ? (obj.techStack as unknown[])
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim())
        .filter((t) => {
          const key = t.toLowerCase();
          if (seenStack.has(key)) return false;
          seenStack.add(key);
          return true;
        })
        .slice(0, 24)
    : [];

  const affiliations = Array.isArray(obj.affiliations)
    ? (obj.affiliations as unknown[])
        .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
        .map((a) => a.trim())
    : [];

  const growingInterests: GrowingInterest[] = Array.isArray(obj.growingInterests)
    ? (obj.growingInterests as unknown[])
        .filter(
          (item): item is GrowingInterest =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof (item as GrowingInterest).title === 'string' &&
                (item as GrowingInterest).title.trim().length > 0
            )
        )
        .map((item, idx) => ({
          index: String(idx + 1).padStart(2, '0'),
          framing:
            typeof item.framing === 'string' && item.framing.trim()
              ? item.framing.trim()
              : 'Active Exploration',
          title: item.title.trim(),
          description:
            typeof item.description === 'string' ? item.description.trim() : '',
          focusPoints: Array.isArray(item.focusPoints)
            ? item.focusPoints
                .filter((fp): fp is string => typeof fp === 'string' && fp.trim().length > 0)
                .map((fp) => fp.trim())
            : [],
        }))
    : [];

  const education: EducationEntry[] = Array.isArray(obj.education)
    ? (obj.education as unknown[])
        .filter(
          (item): item is EducationEntry =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof (item as EducationEntry).credential === 'string' &&
                (item as EducationEntry).credential.trim().length > 0
            )
        )
        .map((item) => ({
          credential: item.credential.trim(),
          institution:
            typeof item.institution === 'string' ? item.institution.trim() : '',
          period: typeof item.period === 'string' ? item.period.trim() : '',
        }))
    : [];

  const experience: ExperienceEntry[] = Array.isArray(obj.experience)
    ? (obj.experience as unknown[])
        .filter(
          (item): item is ExperienceEntry =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof (item as ExperienceEntry).role === 'string' &&
                (item as ExperienceEntry).role.trim().length > 0
            )
        )
        .map((item, idx) => ({
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim()
              : `exp-${idx + 1}`,
          period: typeof item.period === 'string' ? item.period.trim() : '',
          category:
            typeof item.category === 'string' ? item.category.trim() : '',
          location:
            typeof item.location === 'string' ? item.location.trim() : '',
          role: item.role.trim(),
          organization:
            typeof item.organization === 'string'
              ? item.organization.trim()
              : '',
          description:
            typeof item.description === 'string' ? item.description.trim() : '',
          highlights: Array.isArray(item.highlights)
            ? item.highlights
                .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
                .map((h) => h.trim())
            : [],
        }))
    : [];

  const directChannels: DirectChannel[] = Array.isArray(obj.directChannels)
    ? (obj.directChannels as unknown[])
        .filter(
          (item): item is DirectChannel =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof (item as DirectChannel).label === 'string' &&
                (item as DirectChannel).label.trim().length > 0 &&
                typeof (item as DirectChannel).href === 'string' &&
                isSafeContactHref((item as DirectChannel).href)
            )
        )
        .map((item) => ({
          label: item.label.trim(),
          value: typeof item.value === 'string' ? item.value.trim() : '',
          href: item.href.trim(),
        }))
    : [];

  return {
    id: 'profile-content',
    availabilityEnabled:
      typeof obj.availabilityEnabled === 'boolean'
        ? obj.availabilityEnabled
        : true,
    availabilityText:
      str('availabilityText', 'Available for projects & workshops') ||
      'Available for projects & workshops',
    location: str('location'),
    headline,
    heroDescription,
    originQuote: str('originQuote'),
    aboutParagraphs,
    techStack,
    growingInterests,
    education,
    affiliations,
    experience,
    email,
    whatsappNumber: str('whatsappNumber').replace(/[^\d]/g, ''),
    whatsappDisplay: str('whatsappDisplay'),
    directChannels,
    updatedAt: str('updatedAt', new Date().toISOString()),
  };
}

export type {
  CertificateItem,
  CustomCvItem,
  DisplayPictureItem,
  EditableProfileContent,
  GraphicDesignPiece,
  JournalEntry,
  PortfolioBackupSnapshot,
  TechProjectItem,
};
