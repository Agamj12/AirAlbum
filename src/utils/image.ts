import { createId } from './id';
import type { StoredPhotoRecord } from '../types/photo';

const MAX_TEXTURE_SIZE = 512;
const THUMBNAIL_SIZE = 96;
const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function isSupportedPhoto(file: File): boolean {
  return SUPPORTED_TYPES.has(file.type);
}

export async function fileToOptimizedPhotoRecord(file: File): Promise<StoredPhotoRecord> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
    premultiplyAlpha: 'premultiply',
  });

  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_TEXTURE_SIZE);
    const imageBlob = await drawBitmapToBlob(bitmap, width, height, file.type);
    const thumbnailDataUrl = await drawBitmapToDataUrl(bitmap, THUMBNAIL_SIZE);
    const createdAt = new Date().toISOString();

    return {
      id: createId(),
      name: file.name,
      mimeType: imageBlob.type || file.type || 'image/webp',
      width,
      height,
      aspectRatio: width / height,
      blob: imageBlob,
      thumbnailDataUrl,
      createdAt,
    };
  } finally {
    bitmap.close();
  }
}

function fitWithin(width: number, height: number, maxSize: number): { width: number; height: number } {
  const ratio = Math.min(1, maxSize / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

async function drawBitmapToBlob(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  sourceType: string,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { alpha: true });

  if (!context) {
    throw new Error('Could not create image rendering context.');
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);

  const outputType = sourceType === 'image/png' ? 'image/png' : 'image/webp';
  const quality = outputType === 'image/webp' ? 0.88 : undefined;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Could not encode optimized image.'));
          return;
        }
        resolve(blob);
      },
      outputType,
      quality,
    );
  });
}

async function drawBitmapToDataUrl(bitmap: ImageBitmap, maxSize: number): Promise<string> {
  const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSize);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { alpha: true });

  if (!context) {
    throw new Error('Could not create thumbnail rendering context.');
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);

  return canvas.toDataURL('image/webp', 0.75);
}
