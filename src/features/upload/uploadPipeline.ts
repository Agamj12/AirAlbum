import { Euler } from 'three';
import type { PhotoCard, ProcessingPreview, StoredPhotoRecord } from '../../types/photo';
import { fileToOptimizedPhotoRecord, isSupportedPhoto } from '../../utils/image';
import { generateCloudPosition } from '../../utils/math';

export interface UploadPipelineResult {
  cards: PhotoCard[];
  records: StoredPhotoRecord[];
}

export interface UploadPipelineProgress {
  step: 'reading' | 'decoding' | 'textures' | 'space' | 'complete';
  completed: number;
  total: number;
  previews: ProcessingPreview[];
  message: string;
}

export async function processPhotoFiles(
  files: File[],
  onProgress: (progress: UploadPipelineProgress) => void,
): Promise<UploadPipelineResult> {
  const supportedFiles = files.filter(isSupportedPhoto);

  if (supportedFiles.length === 0) {
    throw new Error('Add JPG, PNG, or WEBP photos to build a space.');
  }

  const records: StoredPhotoRecord[] = [];
  const previews: ProcessingPreview[] = [];

  onProgress({
    step: 'reading',
    completed: 0,
    total: supportedFiles.length,
    previews,
    message: 'Reading files',
  });

  for (let index = 0; index < supportedFiles.length; index += 1) {
    const file = supportedFiles[index];

    onProgress({
      step: 'decoding',
      completed: index,
      total: supportedFiles.length,
      previews: previews.slice(-18),
      message: `Decoding ${file.name}`,
    });

    const record = await fileToOptimizedPhotoRecord(file);
    records.push(record);
    previews.push({
      id: record.id,
      name: record.name,
      thumbnailDataUrl: record.thumbnailDataUrl,
    });

    onProgress({
      step: 'textures',
      completed: index + 1,
      total: supportedFiles.length,
      previews: previews.slice(-18),
      message: `Generating texture ${index + 1} of ${supportedFiles.length}`,
    });

    if (index % 8 === 0) {
      await nextFrame();
    }
  }

  onProgress({
    step: 'space',
    completed: supportedFiles.length,
    total: supportedFiles.length,
    previews: previews.slice(-18),
    message: 'Building space',
  });

  const cards = records.map((record, index) => ({
    id: record.id,
    name: record.name,
    imageUrl: URL.createObjectURL(record.blob),
    width: record.width,
    height: record.height,
    aspectRatio: record.aspectRatio,
    position: generateCloudPosition(index, records.length),
    rotation: new Euler(0, 0, 0, 'XYZ'),
    scale: 1,
    createdAt: record.createdAt,
  }));

  onProgress({
    step: 'complete',
    completed: supportedFiles.length,
    total: supportedFiles.length,
    previews: previews.slice(-18),
    message: 'Space ready',
  });

  return { cards, records };
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}
