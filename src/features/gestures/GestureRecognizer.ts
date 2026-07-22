import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { HandGestureCallbacks } from '../../types/gestures';

const THUMB_TIP = 4;
const INDEX_TIP = 8;
const INDEX_MCP = 5;
const PINKY_MCP = 17;
const WRIST = 0;
const FINGER_TIPS = [8, 12, 16, 20];

interface GesturePoint {
  x: number;
  y: number;
  z: number;
}

export class GestureRecognizer {
  private pinchActive = false;
  private previousPinchPoint?: GesturePoint;
  private previousWristAngle?: number;
  private previousTwoHandDistance?: number;
  private previousSwipeSample?: { x: number; y: number; timestamp: number };
  private lastFistAt = 0;
  private thumbsUpStart = 0;
  private thumbsUpTriggered = false;
  private thumbsDownStart = 0;
  private thumbsDownTriggered = false;
  private peaceSignStart = 0;
  private peaceSignTriggered = false;

  constructor(private readonly callbacks: HandGestureCallbacks) {}

  process(hands: NormalizedLandmark[][], timestamp: number): void {
    if (hands.length === 0) {
      this.endPinch();
      this.previousTwoHandDistance = undefined;
      this.previousSwipeSample = undefined;
      this.thumbsUpStart = 0;
      this.thumbsUpTriggered = false;
      this.thumbsDownStart = 0;
      this.thumbsDownTriggered = false;
      this.peaceSignStart = 0;
      this.peaceSignTriggered = false;
      this.callbacks.onPointEnd();
      return;
    }

    const primaryHand = hands[0];
    this.processPinch(primaryHand);
    this.processWristTwist(primaryHand);
    this.processSwipe(primaryHand, timestamp);
    this.processFist(primaryHand, timestamp);
    this.processCustomGestures(primaryHand, timestamp);

    if (!this.pinchActive) {
      this.processPointing(primaryHand, timestamp);
    } else {
      this.callbacks.onPointEnd();
    }

    if (hands.length >= 2) {
      this.processTwoHandScale(hands[0], hands[1]);
    } else {
      this.previousTwoHandDistance = undefined;
    }
  }

  private processPinch(hand: NormalizedLandmark[]): void {
    const distance = landmarkDistance(hand[THUMB_TIP], hand[INDEX_TIP]);
    const isPinching = distance < 0.058;
    const pinchPoint = midpoint(hand[THUMB_TIP], hand[INDEX_TIP]);

    if (isPinching && !this.pinchActive) {
      this.pinchActive = true;
      this.previousPinchPoint = pinchPoint;
      this.callbacks.onGrabStart(pinchPoint);
      return;
    }

    if (!isPinching) {
      this.endPinch();
      return;
    }

    if (!this.previousPinchPoint) {
      this.previousPinchPoint = pinchPoint;
    }

    const depthDelta = pinchPoint.z - this.previousPinchPoint.z;
    if (Math.abs(depthDelta) > 0.0025) {
      this.callbacks.onDepth(-depthDelta * 9.5);
    }

    this.previousPinchPoint = pinchPoint;
    this.callbacks.onGrabMove(pinchPoint);
  }

  private processWristTwist(hand: NormalizedLandmark[]): void {
    const indexBase = hand[INDEX_MCP];
    const pinkyBase = hand[PINKY_MCP];
    const angle = Math.atan2(pinkyBase.y - indexBase.y, pinkyBase.x - indexBase.x);

    if (this.previousWristAngle !== undefined && this.pinchActive) {
      const delta = normalizeAngle(angle - this.previousWristAngle);
      if (Math.abs(delta) > 0.012) {
        this.callbacks.onRotate(delta);
      }
    }

    this.previousWristAngle = angle;
  }

  private processTwoHandScale(left: NormalizedLandmark[], right: NormalizedLandmark[]): void {
    const leftPalm = left[WRIST];
    const rightPalm = right[WRIST];
    const distance = landmarkDistance(leftPalm, rightPalm);

    if (this.previousTwoHandDistance !== undefined) {
      const delta = distance - this.previousTwoHandDistance;
      if (Math.abs(delta) > 0.006) {
        this.callbacks.onScale(delta * 8);
      }
    }

    this.previousTwoHandDistance = distance;
  }

  private processSwipe(hand: NormalizedLandmark[], timestamp: number): void {
    if (!isOpenHand(hand)) {
      this.previousSwipeSample = undefined;
      return;
    }

    const wrist = hand[WRIST];
    const sample = { x: 1 - wrist.x, y: wrist.y, timestamp };

    if (this.previousSwipeSample) {
      const elapsedSeconds = Math.max(0.001, (timestamp - this.previousSwipeSample.timestamp) / 1000);
      const velocityX = (sample.x - this.previousSwipeSample.x) / elapsedSeconds;
      const velocityY = (sample.y - this.previousSwipeSample.y) / elapsedSeconds;

      if (Math.abs(velocityX) > 1.8 || Math.abs(velocityY) > 1.6) {
        this.callbacks.onSpin({ x: velocityX * 0.42, y: velocityY * 0.24 });
        this.previousSwipeSample = undefined;
        return;
      }
    }

    this.previousSwipeSample = sample;
  }

  private processFist(hand: NormalizedLandmark[], timestamp: number): void {
    if (!isFist(hand) || timestamp - this.lastFistAt < 700) {
      return;
    }

    this.lastFistAt = timestamp;
    this.callbacks.onStopMotion();
  }

  private endPinch(): void {
    if (this.pinchActive) {
      this.callbacks.onGrabEnd();
    }
    this.pinchActive = false;
    this.previousPinchPoint = undefined;
    this.previousWristAngle = undefined;
  }

  private processCustomGestures(hand: NormalizedLandmark[], timestamp: number): void {
    // 1. Thumbs Up (Star/Favorite) - requires 800ms hold
    if (isThumbsUp(hand)) {
      if (this.thumbsUpStart === 0) {
        this.thumbsUpStart = timestamp;
      } else if (timestamp - this.thumbsUpStart > 800 && !this.thumbsUpTriggered) {
        this.thumbsUpTriggered = true;
        this.callbacks.onToggleStar();
      }
    } else {
      this.thumbsUpStart = 0;
      this.thumbsUpTriggered = false;
    }

    // 2. Thumbs Down (Delete/Bin) - requires 800ms hold
    if (isThumbsDown(hand)) {
      if (this.thumbsDownStart === 0) {
        this.thumbsDownStart = timestamp;
      } else if (timestamp - this.thumbsDownStart > 800 && !this.thumbsDownTriggered) {
        this.thumbsDownTriggered = true;
        this.callbacks.onDelete();
      }
    } else {
      this.thumbsDownStart = 0;
      this.thumbsDownTriggered = false;
    }

    // 3. Peace Sign (Preview Lightbox) - requires 800ms hold
    if (isPeaceSign(hand)) {
      if (this.peaceSignStart === 0) {
        this.peaceSignStart = timestamp;
      } else if (timestamp - this.peaceSignStart > 800 && !this.peaceSignTriggered) {
        this.peaceSignTriggered = true;
        this.callbacks.onPreview();
      }
    } else {
      this.peaceSignStart = 0;
      this.peaceSignTriggered = false;
    }
  }

  private processPointing(hand: NormalizedLandmark[], _timestamp: number): void {
    if (isPointing(hand)) {
      const indexTip = hand[INDEX_TIP];
      this.callbacks.onPoint({
        x: 1 - indexTip.x,
        y: indexTip.y,
      });
    } else {
      this.callbacks.onPointEnd();
    }
  }
}

function midpoint(a: NormalizedLandmark, b: NormalizedLandmark): GesturePoint {
  return {
    x: 1 - (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: (a.z + b.z) / 2,
  };
}

function landmarkDistance(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.35);
}

function normalizeAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function isOpenHand(hand: NormalizedLandmark[]): boolean {
  const wrist = hand[WRIST];
  return FINGER_TIPS.every((tip) => landmarkDistance(hand[tip], wrist) > 0.2);
}

function isFist(hand: NormalizedLandmark[]): boolean {
  const wrist = hand[WRIST];
  const curledFingerCount = FINGER_TIPS.filter((tip) => landmarkDistance(hand[tip], wrist) < 0.18).length;
  return curledFingerCount >= 3;
}

function isThumbsUp(hand: NormalizedLandmark[]): boolean {
  const wrist = hand[WRIST];
  const thumbTip = hand[THUMB_TIP];
  const indexTip = hand[INDEX_TIP];
  const middleTip = hand[12];
  const ringTip = hand[16];
  const pinkyTip = hand[20];

  const otherFingersCurled = [indexTip, middleTip, ringTip, pinkyTip].every(
    (tip) => landmarkDistance(tip, wrist) < 0.22
  );

  const thumbExtended = landmarkDistance(thumbTip, wrist) > 0.22;
  const thumbPointingUp = thumbTip.y < hand[INDEX_MCP].y - 0.05;

  return otherFingersCurled && thumbExtended && thumbPointingUp;
}

function isThumbsDown(hand: NormalizedLandmark[]): boolean {
  const wrist = hand[WRIST];
  const thumbTip = hand[THUMB_TIP];
  const indexTip = hand[INDEX_TIP];
  const middleTip = hand[12];
  const ringTip = hand[16];
  const pinkyTip = hand[20];

  const otherFingersCurled = [indexTip, middleTip, ringTip, pinkyTip].every(
    (tip) => landmarkDistance(tip, wrist) < 0.22
  );

  const thumbExtended = landmarkDistance(thumbTip, wrist) > 0.22;
  const thumbPointingDown = thumbTip.y > hand[INDEX_MCP].y + 0.05;

  return otherFingersCurled && thumbExtended && thumbPointingDown;
}

function isPeaceSign(hand: NormalizedLandmark[]): boolean {
  const wrist = hand[WRIST];
  const indexTip = hand[INDEX_TIP];
  const middleTip = hand[12];
  const ringTip = hand[16];
  const pinkyTip = hand[20];

  const indexExtended = landmarkDistance(indexTip, wrist) > 0.25;
  const middleExtended = landmarkDistance(middleTip, wrist) > 0.25;

  const ringCurled = landmarkDistance(ringTip, wrist) < 0.18;
  const pinkyCurled = landmarkDistance(pinkyTip, wrist) < 0.18;

  const thumbClosed = landmarkDistance(hand[THUMB_TIP], hand[INDEX_MCP]) < 0.14;

  return indexExtended && middleExtended && ringCurled && pinkyCurled && thumbClosed;
}

function isPointing(hand: NormalizedLandmark[]): boolean {
  const wrist = hand[WRIST];
  const indexTip = hand[INDEX_TIP];
  const middleTip = hand[12];
  const ringTip = hand[16];
  const pinkyTip = hand[20];

  const indexExtended = landmarkDistance(indexTip, wrist) > 0.25;

  const otherFingersCurled = [middleTip, ringTip, pinkyTip].every(
    (tip) => landmarkDistance(tip, wrist) < 0.22
  );

  const thumbClosed = landmarkDistance(hand[THUMB_TIP], hand[INDEX_MCP]) < 0.15;

  return indexExtended && otherFingersCurled && thumbClosed;
}
