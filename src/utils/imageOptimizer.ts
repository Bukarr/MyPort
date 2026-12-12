import {
  computeTargetDimensions,
  estimateDataUrlBytes,
  MAX_IMAGE_EDGE_PX,
  MAX_OPTIMIZED_IMAGE_BYTES,
  validateDesignFileMeta,
} from './designValidation';

export interface OptimizedImageResult {
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  byteSize: number;
  originalByteSize: number;
  formatLabel: string;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Failed to read the selected image file.'));
    };
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('The selected file could not be decoded as an image.'));
    img.src = src;
  });
}

export async function optimizeDesignImage(
  file: File
): Promise<OptimizedImageResult> {
  const validationError = validateDesignFileMeta({
    type: file.type,
    size: file.size,
    name: file.name,
  });
  if (validationError) {
    throw new Error(validationError);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;

    if (!naturalWidth || !naturalHeight) {
      throw new Error('Could not determine image dimensions.');
    }

    const { width, height, wasResized } = computeTargetDimensions(
      naturalWidth,
      naturalHeight,
      MAX_IMAGE_EDGE_PX
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    let candidateDataUrl = canvas.toDataURL('image/webp', 0.88);
    let candidateMime = 'image/webp';
    if (!candidateDataUrl.startsWith('data:image/webp')) {
      candidateDataUrl = canvas.toDataURL('image/jpeg', 0.88);
      candidateMime = 'image/jpeg';
    }

    let finalDataUrl = candidateDataUrl;
    let finalMime = candidateMime;
    let finalByteSize = estimateDataUrlBytes(candidateDataUrl);

    // If the original file didn't need resizing and is already smaller or very compact, keep original crisp bytes
    if (!wasResized && file.size <= 250 * 1024 && file.size <= finalByteSize) {
      const originalDataUrl = await fileToDataUrl(file);
      finalDataUrl = originalDataUrl;
      finalMime = file.type;
      finalByteSize = file.size;
    }

    // If still above upload limit, step down WebP quality gently once
    if (finalByteSize > MAX_OPTIMIZED_IMAGE_BYTES) {
      const tighterUrl = canvas.toDataURL('image/webp', 0.78);
      const tighterBytes = estimateDataUrlBytes(tighterUrl);
      if (tighterUrl.startsWith('data:image/webp') && tighterBytes <= MAX_OPTIMIZED_IMAGE_BYTES) {
        finalDataUrl = tighterUrl;
        finalMime = 'image/webp';
        finalByteSize = tighterBytes;
      } else {
        throw new Error(
          'Optimized image is still over 5 MB. Please upload a smaller image file.'
        );
      }
    }

    const extLabel =
      finalMime === 'image/webp'
        ? 'WebP'
        : finalMime === 'image/png'
          ? 'PNG'
          : 'JPEG';

    return {
      dataUrl: finalDataUrl,
      mimeType: finalMime,
      width,
      height,
      byteSize: finalByteSize,
      originalByteSize: file.size,
      formatLabel: `${extLabel} · ${width}×${height}`,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
