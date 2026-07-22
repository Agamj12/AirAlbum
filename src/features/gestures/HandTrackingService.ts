import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import { GestureRecognizer } from './GestureRecognizer';
import type { HandGestureCallbacks } from '../../types/gestures';

const DEFAULT_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const DEFAULT_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export interface HandTrackingStatus {
  state: 'idle' | 'loading' | 'running' | 'error';
  message: string;
}

export class HandTrackingService {
  private handLandmarker?: HandLandmarker;
  private recognizer?: GestureRecognizer;
  private running = false;
  private animationFrame = 0;
  private lastVideoTime = -1;

  constructor(
    private readonly video: HTMLVideoElement,
    callbacks: HandGestureCallbacks,
    private readonly onStatus: (status: HandTrackingStatus) => void,
    private readonly onLandmarks?: (landmarks: NormalizedLandmark[][]) => void,
  ) {
    this.recognizer = new GestureRecognizer(callbacks);
  }

  async start(): Promise<void> {
    if (this.running) {
      return;
    }

    this.onStatus({ state: 'loading', message: 'Loading hand tracking' });

    try {
      this.handLandmarker = await this.createHandLandmarker();
      this.running = true;
      this.onStatus({ state: 'running', message: 'Hand tracking active' });
      this.tick();
    } catch (error) {
      this.running = false;
      this.onStatus({
        state: 'error',
        message: error instanceof Error ? error.message : 'Could not start hand tracking',
      });
    }
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.animationFrame);
    this.onStatus({ state: 'idle', message: 'Hand tracking off' });
    this.onLandmarks?.([]);
  }

  dispose(): void {
    this.stop();
    this.handLandmarker?.close();
    this.handLandmarker = undefined;
  }

  private async createHandLandmarker(): Promise<HandLandmarker> {
    const wasmUrl = import.meta.env.VITE_MEDIAPIPE_WASM_URL ?? DEFAULT_WASM_URL;
    const modelUrl = import.meta.env.VITE_MEDIAPIPE_HAND_MODEL_URL ?? DEFAULT_MODEL_URL;
    const vision = await FilesetResolver.forVisionTasks(wasmUrl);

    return HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: modelUrl,
        delegate: 'GPU',
      },
      numHands: 2,
      runningMode: 'VIDEO',
      minHandDetectionConfidence: 0.62,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
    });
  }

  private tick = (): void => {
    if (!this.running || !this.handLandmarker) {
      return;
    }

    if (this.video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const result: HandLandmarkerResult = this.handLandmarker.detectForVideo(this.video, performance.now());
      this.recognizer?.process(result.landmarks, performance.now());
      this.onLandmarks?.(result.landmarks);
    } else if (this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      this.onLandmarks?.([]);
    }

    this.animationFrame = requestAnimationFrame(this.tick);
  };
}
