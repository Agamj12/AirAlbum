import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export type GestureName =
  | 'pinch'
  | 'pinch-move'
  | 'pull-forward'
  | 'push-away'
  | 'wrist-twist'
  | 'two-hand-expand'
  | 'two-hand-contract'
  | 'open-hand-swipe'
  | 'fist'
  | 'none';

export interface GestureFrame {
  name: GestureName;
  hands: NormalizedLandmark[][];
  timestamp: number;
  confidence: number;
}

export interface HandGestureCallbacks {
  onGrabStart(normalized: { x: number; y: number; z: number }): void;
  onGrabMove(normalized: { x: number; y: number; z: number }): void;
  onGrabEnd(): void;
  onDepth(delta: number): void;
  onRotate(deltaRadians: number): void;
  onScale(delta: number): void;
  onSpin(velocity: { x: number; y: number }): void;
  onStopMotion(): void;
  onToggleStar(): void;
  onPreview(): void;
  onDelete(): void;
  onPoint(normalized: { x: number; y: number }): void;
  onPointEnd(): void;
}
