import type { Euler, Vector3 } from 'three';

export interface PhotoCard {
  id: string;
  name: string;
  position: Vector3;
  rotation: Euler;
  scale: number;
  imageUrl: string;
  width: number;
  height: number;
  aspectRatio: number;
  createdAt: string;
  starred?: boolean;
}

export interface SerializableVector3 {
  x: number;
  y: number;
  z: number;
}

export interface SerializableEuler {
  x: number;
  y: number;
  z: number;
  order: string;
}

export interface SerializablePhotoCard {
  id: string;
  name: string;
  position: SerializableVector3;
  rotation: SerializableEuler;
  scale: number;
  width: number;
  height: number;
  aspectRatio: number;
  createdAt: string;
  starred?: boolean;
}

export interface WorkspaceCameraSnapshot {
  position: SerializableVector3;
  target: SerializableVector3;
  zoom: number;
}

export interface WorkspaceExport {
  cards: SerializablePhotoCard[];
  camera: WorkspaceCameraSnapshot;
  createdAt: string;
  product: 'PhotoSpace AR' | 'AirAlbum';
  version: 1;
}

export interface StoredPhotoRecord {
  id: string;
  name: string;
  mimeType: string;
  width: number;
  height: number;
  aspectRatio: number;
  blob: Blob;
  thumbnailDataUrl: string;
  createdAt: string;
}

export interface ProcessingPreview {
  id: string;
  name: string;
  thumbnailDataUrl: string;
}

export interface ProcessingState {
  step: 'idle' | 'reading' | 'decoding' | 'textures' | 'space' | 'complete';
  total: number;
  completed: number;
  previews: ProcessingPreview[];
  message: string;
}

export interface WorkspaceStats {
  cardCount: number;
  textureCount: number;
  selectedName?: string;
  memoryEstimateMb: number;
}
