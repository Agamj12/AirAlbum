import { Euler, Vector3 } from 'three';
import type {
  PhotoCard,
  SerializableEuler,
  SerializablePhotoCard,
  SerializableVector3,
} from '../types/photo';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function vectorToSerializable(vector: Vector3): SerializableVector3 {
  return { x: vector.x, y: vector.y, z: vector.z };
}

export function eulerToSerializable(euler: Euler): SerializableEuler {
  return { x: euler.x, y: euler.y, z: euler.z, order: euler.order };
}

export function serializableToVector3(vector: SerializableVector3): Vector3 {
  return new Vector3(vector.x, vector.y, vector.z);
}

export function serializableToEuler(euler: SerializableEuler): Euler {
  return new Euler(euler.x, euler.y, euler.z, euler.order as Euler['order']);
}

export function serializeCard(card: PhotoCard): SerializablePhotoCard {
  return {
    id: card.id,
    name: card.name,
    position: vectorToSerializable(card.position),
    rotation: eulerToSerializable(card.rotation),
    scale: card.scale,
    width: card.width,
    height: card.height,
    aspectRatio: card.aspectRatio,
    createdAt: card.createdAt,
    starred: card.starred,
  };
}

export function generateCloudPosition(index: number, total: number): Vector3 {
  const normalized = (index + 0.5) / Math.max(total, 1);
  const theta = GOLDEN_ANGLE * index;
  const y = 1 - normalized * 2;
  const radius = Math.sqrt(Math.max(0, 1 - y * y));
  const depthJitter = ((index * 7919) % 100) / 100;
  const spread = Math.min(10, 3.4 + Math.sqrt(total) * 0.34);
  const x = Math.cos(theta) * radius * spread;
  const z = Math.sin(theta) * radius * spread - 2.2 - depthJitter * 4.8;

  return new Vector3(x, y * spread * 0.62, z);
}

export function makeInitialRotation(): Euler {
  return new Euler(0, 0, 0, 'XYZ');
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function damp(current: number, target: number, lambda: number, delta: number): number {
  return target + (current - target) * Math.exp(-lambda * delta);
}
