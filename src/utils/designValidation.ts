import type { GraphicDesignPiece } from '../data/portfolioData';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB raw input ceiling
export const MAX_OPTIMIZED_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB optimized browser storage ceiling
export const MAX_IMAGE_EDGE_PX = 1600;

export interface DesignFileMeta {
  type: string;
  size: number;
  name?: string;
}

export interface DesignFormValidationInput {
  title: string;
  description: string;
  categoryLabel: string;
  hasImage: boolean;
}

export interface DesignFormErrors {
  image?: string;
  title?: string;
  description?: string;
  categoryLabel?: string;
}

export function validateDesignFileMeta(file: DesignFileMeta): string | null {
  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    )
  ) {
    return 'Unsupported image format. Please upload a PNG, JPEG, or WebP file.';
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return 'Selected file appears to be empty.';
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return 'Image exceeds the 15 MB input limit. Please choose a smaller file.';
  }

  return null;
}

export function validateDesignFormInput(input: DesignFormValidationInput): {
  isValid: boolean;
  errors: DesignFormErrors;
} {
  const errors: DesignFormErrors = {};
  const trimmedTitle = input.title.trim();
  const trimmedDescription = input.description.trim();
  const trimmedCategory = input.categoryLabel.trim();

  if (!input.hasImage) {
    errors.image = 'Please upload an image for this design project.';
  }

  if (trimmedTitle.length < 2) {
    errors.title = 'Enter a project title (at least 2 characters).';
  } else if (trimmedTitle.length > 120) {
    errors.title = 'Project title must be 120 characters or fewer.';
  }

  if (trimmedDescription.length < 4) {
    errors.description = 'Enter a short description (at least 4 characters).';
  } else if (trimmedDescription.length > 400) {
    errors.description = 'Description must be 400 characters or fewer.';
  }

  if (!trimmedCategory) {
    errors.categoryLabel = 'Please select a category.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeTargetDimensions(
  width: number,
  height: number,
  maxEdge: number = MAX_IMAGE_EDGE_PX
): { width: number; height: number; wasResized: boolean } {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const longestEdge = Math.max(safeWidth, safeHeight);

  if (longestEdge <= maxEdge) {
    return { width: safeWidth, height: safeHeight, wasResized: false };
  }

  const scale = maxEdge / longestEdge;
  return {
    width: Math.max(1, Math.round(safeWidth * scale)),
    height: Math.max(1, Math.round(safeHeight * scale)),
    wasResized: true,
  };
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) {
    return '0 KB';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function mergeDesignsOnCreate(
  current: GraphicDesignPiece[],
  created: GraphicDesignPiece
): GraphicDesignPiece[] {
  return [...current, created];
}

export function mergeDesignsOnUpdate(
  current: GraphicDesignPiece[],
  updated: GraphicDesignPiece
): GraphicDesignPiece[] {
  return current.map((item) => (item.id === updated.id ? updated : item));
}

export function removeDesignById(
  current: GraphicDesignPiece[],
  deletedId: string
): GraphicDesignPiece[] {
  return current.filter((item) => item.id !== deletedId);
}
