export interface MouseInteractionHost {
  hitTest(clientX: number, clientY: number): string | undefined;
  selectCard(id?: string): void;
  hoverCard(id?: string): void;
  beginCardDrag(id: string, clientX: number, clientY: number): void;
  dragCard(clientX: number, clientY: number): void;
  endCardDrag(): void;
  rotateScene(deltaX: number, deltaY: number): void;
  zoomScene(deltaY: number): void;
  focusCard(id: string): void;
}

export class MouseInteractionController {
  private readonly canvas: HTMLCanvasElement;
  private readonly host: MouseInteractionHost;
  private isCardDragging = false;
  private isSceneRotating = false;
  private lastPointer?: { x: number; y: number };

  constructor(canvas: HTMLCanvasElement, host: MouseInteractionHost) {
    this.canvas = canvas;
    this.host = host;
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('dblclick', this.handleDoubleClick);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.preventContextMenu);
  }

  dispose(): void {
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('dblclick', this.handleDoubleClick);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('contextmenu', this.preventContextMenu);
  }

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.isCardDragging) {
      this.host.dragCard(event.clientX, event.clientY);
      return;
    }

    if (this.isSceneRotating && this.lastPointer) {
      const deltaX = event.clientX - this.lastPointer.x;
      const deltaY = event.clientY - this.lastPointer.y;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      this.host.rotateScene(deltaX, deltaY);
      return;
    }

    this.host.hoverCard(this.host.hitTest(event.clientX, event.clientY));
  };

  private handlePointerDown = (event: PointerEvent): void => {
    this.canvas.setPointerCapture(event.pointerId);

    if (event.button === 2 || event.buttons === 2) {
      this.isSceneRotating = true;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      return;
    }

    const hitId = this.host.hitTest(event.clientX, event.clientY);
    this.host.selectCard(hitId);

    if (hitId) {
      this.isCardDragging = true;
      this.host.beginCardDrag(hitId, event.clientX, event.clientY);
    }
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (this.canvas.hasPointerCapture(event.pointerId)) {
      this.canvas.releasePointerCapture(event.pointerId);
    }
    this.isCardDragging = false;
    this.isSceneRotating = false;
    this.lastPointer = undefined;
    this.host.endCardDrag();
  };

  private handleDoubleClick = (event: MouseEvent): void => {
    const hitId = this.host.hitTest(event.clientX, event.clientY);
    if (hitId) {
      this.host.focusCard(hitId);
    }
  };

  private handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.host.zoomScene(event.deltaY);
  };

  private preventContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };
}
