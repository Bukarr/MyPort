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

    const MAX_CLOUD_DATA_URL_CHARS = 700_000;

    const encodeAtQuality = (
      sourceCanvas: HTMLCanvasElement,
      quality: number
    ): { dataUrl: string; mime: string } => {
      const webpUrl = sourceCanvas.toDataURL('image/webp', quality);
      if (webpUrl.startsWith('data:image/webp')) {
        return { dataUrl: webpUrl, mime: 'image/webp' };
      }
      return {
        dataUrl: sourceCanvas.toDataURL('image/jpeg', quality),
        mime: 'image/jpeg',
      };
    };

    let finalWidth = width;
    let finalHeight = height;
    let { dataUrl: finalDataUrl, mime: finalMime } = encodeAtQuality(canvas, 0.85);
    let finalByteSize = estimateDataUrlBytes(finalDataUrl);

    // If the original file didn't need resizing and is already compact and cloud-safe, preserve original bytes
    if (!wasResized && file.size <= 220 * 1024) {
      const originalDataUrl = await fileToDataUrl(file);
      if (
        originalDataUrl.length <= MAX_CLOUD_DATA_URL_CHARS &&
        originalDataUrl.length <= finalDataUrl.length
      ) {
        finalDataUrl = originalDataUrl;
        finalMime = file.type;
        finalByteSize = file.size;
      }
    }

    // Step down WebP/JPEG quality gently if needed to stay safely below Firestore's 1 MiB doc cap
    if (finalDataUrl.length > MAX_CLOUD_DATA_URL_CHARS) {
      const qualitySteps = [0.76, 0.66, 0.56, 0.46];
      for (const q of qualitySteps) {
        const candidate = encodeAtQuality(canvas, q);
        if (candidate.dataUrl.length <= MAX_CLOUD_DATA_URL_CHARS) {
          finalDataUrl = candidate.dataUrl;
          finalMime = candidate.mime;
          finalByteSize = estimateDataUrlBytes(candidate.dataUrl);
          break;
        }
      }
    }

    // If still above cloud limit (e.g., very noisy high-res photo), step down dimensions gracefully
    if (finalDataUrl.length > MAX_CLOUD_DATA_URL_CHARS) {
      const edgeSteps = [1280, 1024, 840, 680];
      for (const edge of edgeSteps) {
        const dims = computeTargetDimensions(naturalWidth, naturalHeight, edge);
        const scaledCanvas = document.createElement('canvas');
        scaledCanvas.width = dims.width;
        scaledCanvas.height = dims.height;
        const scaledCtx = scaledCanvas.getContext('2d');
        if (!scaledCtx) continue;
        scaledCtx.imageSmoothingEnabled = true;
        scaledCtx.imageSmoothingQuality = 'high';
        scaledCtx.drawImage(img, 0, 0, dims.width, dims.height);

        const candidate = encodeAtQuality(scaledCanvas, 0.72);
        if (candidate.dataUrl.length <= MAX_CLOUD_DATA_URL_CHARS) {
          finalDataUrl = candidate.dataUrl;
          finalMime = candidate.mime;
          finalByteSize = estimateDataUrlBytes(candidate.dataUrl);
          finalWidth = dims.width;
          finalHeight = dims.height;
          break;
        }
        const tighter = encodeAtQuality(scaledCanvas, 0.55);
        if (tighter.dataUrl.length <= MAX_CLOUD_DATA_URL_CHARS) {
          finalDataUrl = tighter.dataUrl;
          finalMime = tighter.mime;
          finalByteSize = estimateDataUrlBytes(tighter.dataUrl);
          finalWidth = dims.width;
          finalHeight = dims.height;
          break;
        }
      }
    }

    if (
      finalByteSize > MAX_OPTIMIZED_IMAGE_BYTES ||
      finalDataUrl.length > MAX_CLOUD_DATA_URL_CHARS
    ) {
      throw new Error(
        'Image could not be compressed to fit cloud storage limits. Please upload a smaller image file.'
      );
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
      width: finalWidth,
      height: finalHeight,
      byteSize: finalByteSize,
      originalByteSize: file.size,
      formatLabel: `${extLabel} · ${finalWidth}×${finalHeight}`,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
