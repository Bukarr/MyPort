import type {
  CertificateItem,
  TechProjectImage,
  TechProjectItem,
} from '../data/portfolioData';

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

export type { CertificateItem, TechProjectItem };
