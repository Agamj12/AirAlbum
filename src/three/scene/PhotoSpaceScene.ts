import * as THREE from 'three';
import type { PhotoCard, WorkspaceCameraSnapshot, WorkspaceStats } from '../../types/photo';
import { cameraSnapshotFromVectors } from '../../features/persistence/layoutSerializer';
import { clamp } from '../../utils/math';
import { SceneMotion } from '../controls/SceneMotion';
import { createComposer, type ComposerBundle } from '../effects/createComposer';
import { MouseInteractionController, type MouseInteractionHost } from '../interactions/MouseInteractionController';
import { PhotoCardMesh } from '../objects/PhotoCardMesh';

export interface PhotoSpaceSceneCallbacks {
  onSelect?: (id?: string) => void;
  onHover?: (id?: string) => void;
  onTransform?: (card: Pick<PhotoCard, 'id' | 'position' | 'rotation' | 'scale'>) => void;
  onStats?: (stats: Partial<WorkspaceStats>) => void;
  onDelete?: (id: string) => void;
}

export class PhotoSpaceScene implements MouseInteractionHost {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  readonly scene = new THREE.Scene();
  readonly sceneRoot = new THREE.Group();
  private readonly cardRoot = new THREE.Group();
  private readonly environmentRoot = new THREE.Group();
  private readonly textureLoader = new THREE.TextureLoader();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly motion = new SceneMotion();
  private readonly clock = new THREE.Clock();
  private readonly cards = new Map<string, PhotoCardMesh>();
  private readonly callbacks: PhotoSpaceSceneCallbacks;
  private readonly composerBundle: ComposerBundle;
  private readonly mouseController: MouseInteractionController;
  private readonly resizeObserver: ResizeObserver;
  private animationFrame = 0;
  private selectedId?: string;
  private hoveredId?: string;
  private dragPlane = new THREE.Plane();
  private dragOffset = new THREE.Vector3();
  private dragIntersection = new THREE.Vector3();
  private trashBin!: THREE.Group;
  private trashBinMesh!: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private trashBinLabel!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly trashBinPosition = new THREE.Vector3(4.2, -2.4, 0.5);
  private deletingCards = new Map<string, {
    mesh: PhotoCardMesh;
    startPosition: THREE.Vector3;
    startRotation: THREE.Euler;
    startScale: number;
    progress: number;
  }>();

  constructor(private readonly container: HTMLElement, callbacks: PhotoSpaceSceneCallbacks = {}) {
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: false,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'absolute inset-0 h-full w-full touch-none';
    this.renderer.domElement.setAttribute('aria-label', 'Three dimensional photo workspace');
    this.container.appendChild(this.renderer.domElement);

    const size = this.getSize();
    this.camera = new THREE.PerspectiveCamera(45, size.x / size.y, 0.1, 90);
    this.camera.position.copy(this.motion.targetCameraPosition);

    this.scene.add(this.environmentRoot);
    this.scene.add(this.sceneRoot);
    this.sceneRoot.add(this.cardRoot);
    this.createEnvironment();
    this.createTrashBin();

    this.composerBundle = createComposer(this.renderer, this.scene, this.camera, size);
    this.resize();

    this.mouseController = new MouseInteractionController(this.renderer.domElement, this);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
  }

  start(): void {
    this.clock.start();
    this.animate();
  }

  stop(): void {
    cancelAnimationFrame(this.animationFrame);
    this.clock.stop();
  }

  dispose(): void {
    this.stop();
    this.mouseController.dispose();
    this.resizeObserver.disconnect();
    for (const mesh of this.cards.values()) {
      mesh.dispose();
    }
    this.cards.clear();

    this.trashBinMesh.geometry.dispose();
    this.trashBinMesh.material.dispose();
    this.trashBinLabel.geometry.dispose();
    this.trashBinLabel.material.map?.dispose();
    this.trashBinLabel.material.dispose();
    this.environmentRoot.traverse((object) => {
      if (object instanceof THREE.Points || object instanceof THREE.Mesh) {
        object.geometry.dispose();
        if (Array.isArray(object.material)) {
          object.material.forEach((material) => material.dispose());
        } else {
          object.material.dispose();
        }
      }
    });
    this.composerBundle.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  setCards(cards: PhotoCard[]): void {
    const nextIds = new Set(cards.map((card) => card.id));

    for (const [id, mesh] of this.cards) {
      if (!nextIds.has(id)) {
        this.cardRoot.remove(mesh.group);
        mesh.dispose();
        this.cards.delete(id);
      }
    }

    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    for (const card of cards) {
      const existing = this.cards.get(card.id);
      if (existing) {
        existing.update(card);
      } else {
        const mesh = new PhotoCardMesh(card, this.textureLoader, anisotropy);
        this.cards.set(card.id, mesh);
        this.cardRoot.add(mesh.group);
      }
    }

    this.refreshVisualState();
    this.callbacks.onStats?.({
      cardCount: cards.length,
      textureCount: this.cards.size,
      memoryEstimateMb: Number((cards.reduce((sum, card) => sum + card.width * card.height * 4, 0) / 1024 / 1024).toFixed(1)),
    });
  }

  setSelection(selectedId?: string, hoveredId?: string): void {
    this.selectedId = selectedId;
    this.hoveredId = hoveredId;
    this.refreshVisualState();
  }

  hitTest(clientX: number, clientY: number): string | undefined {
    this.setPointer(clientX, clientY);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const intersects = this.raycaster.intersectObjects(
      Array.from(this.cards.values()).map((mesh) => mesh.imageMesh),
      false,
    );
    return intersects[0]?.object.userData.cardId;
  }

  hitTestNormalized(x: number, y: number): string | undefined {
    this.pointer.set(x * 2 - 1, -(y * 2 - 1));
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const intersects = this.raycaster.intersectObjects(
      Array.from(this.cards.values()).map((mesh) => mesh.imageMesh),
      false,
    );
    return intersects[0]?.object.userData.cardId;
  }

  selectCard(id?: string): void {
    this.selectedId = id;
    this.callbacks.onSelect?.(id);
    this.refreshVisualState();
  }

  hoverCard(id?: string): void {
    if (this.hoveredId === id) {
      return;
    }
    this.hoveredId = id;
    this.callbacks.onHover?.(id);
    this.refreshVisualState();
  }

  beginCardDrag(id: string, clientX: number, clientY: number): void {
    const mesh = this.cards.get(id);
    if (!mesh) {
      return;
    }
    const worldPosition = mesh.group.getWorldPosition(new THREE.Vector3());
    const cameraDirection = this.camera.getWorldDirection(new THREE.Vector3());
    this.dragPlane.setFromNormalAndCoplanarPoint(cameraDirection, worldPosition);
    this.setPointer(clientX, clientY);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragIntersection)) {
      this.dragOffset.copy(worldPosition).sub(this.dragIntersection);
    }
  }

  dragCard(clientX: number, clientY: number): void {
    const mesh = this.selectedId ? this.cards.get(this.selectedId) : undefined;
    if (!mesh) {
      return;
    }
    this.setPointer(clientX, clientY);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragIntersection)) {
      const nextWorldPosition = this.dragIntersection.clone().add(this.dragOffset);
      const nextLocalPosition = this.sceneRoot.worldToLocal(nextWorldPosition.clone());
      mesh.group.position.copy(nextLocalPosition);
      this.emitTransform(mesh);

      const dist = nextLocalPosition.distanceTo(this.trashBinPosition);
      if (dist < 1.15) {
        this.trashBinMesh.material.color.set('#c084fc');
        this.trashBinMesh.material.opacity = 0.68;
        this.trashBinLabel.material.opacity = 1.0;
      } else {
        this.trashBinMesh.material.color.set('#a855f7');
        this.trashBinMesh.material.opacity = 0.18;
        this.trashBinLabel.material.opacity = 0.64;
      }
    }
  }

  endCardDrag(): void {
    const mesh = this.selectedId ? this.cards.get(this.selectedId) : undefined;
    if (mesh && this.selectedId) {
      const dist = mesh.group.position.distanceTo(this.trashBinPosition);
      if (dist < 1.15) {
        this.animateDelete(this.selectedId);
      }
    }
    this.dragOffset.set(0, 0, 0);
    this.trashBinMesh.material.color.set('#a855f7');
    this.trashBinMesh.material.opacity = 0.18;
    this.trashBinLabel.material.opacity = 0.64;
  }

  animateDelete(id: string): void {
    const mesh = this.cards.get(id);
    if (!mesh) {
      return;
    }

    if (this.selectedId === id) {
      this.selectedId = undefined;
      this.callbacks.onSelect?.(undefined);
    }
    if (this.hoveredId === id) {
      this.hoveredId = undefined;
      this.callbacks.onHover?.(undefined);
    }

    this.cards.delete(id);
    this.deletingCards.set(id, {
      mesh,
      startPosition: mesh.group.position.clone(),
      startRotation: mesh.group.rotation.clone(),
      startScale: mesh.group.scale.x,
      progress: 0,
    });
    this.refreshVisualState();
  }

  private createTrashBin(): void {
    this.trashBin = new THREE.Group();
    this.trashBin.position.copy(this.trashBinPosition);

    const cylinderGeom = new THREE.CylinderGeometry(0.45, 0.35, 0.6, 24, 1, true);
    const cylinderMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.trashBinMesh = new THREE.Mesh(cylinderGeom, cylinderMat);
    this.trashBin.add(this.trashBinMesh);

    const rimGeom = new THREE.RingGeometry(0.44, 0.46, 24);
    const rimMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.32,
      toneMapped: false,
    });
    const topRim = new THREE.Mesh(rimGeom, rimMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 0.3;
    this.trashBin.add(topRim);

    const bottomRim = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.36, 24), rimMat);
    bottomRim.rotation.x = Math.PI / 2;
    bottomRim.position.y = -0.3;
    this.trashBin.add(bottomRim);

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 128;
    labelCanvas.height = 64;
    const ctx = labelCanvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.85)';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🗑 BIN', 64, 32);

    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    this.trashBinLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.35),
      new THREE.MeshBasicMaterial({
        map: labelTexture,
        transparent: true,
        opacity: 0.64,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    this.trashBinLabel.position.y = 0.48;
    this.trashBin.add(this.trashBinLabel);

    this.sceneRoot.add(this.trashBin);
  }

  rotateScene(deltaX: number, deltaY: number): void {
    this.motion.rotateBy(new THREE.Vector2(deltaX * 0.0042, deltaY * 0.0032), this.sceneRoot);
  }

  zoomScene(deltaY: number): void {
    this.motion.zoomBy(deltaY > 0 ? -0.08 : 0.08);
  }

  focusCard(id: string): void {
    const mesh = this.cards.get(id);
    if (!mesh) {
      return;
    }
    this.motion.focus(mesh.group.getWorldPosition(new THREE.Vector3()));
    this.selectCard(id);
  }

  moveSelectedBy(delta: THREE.Vector3): void {
    const mesh = this.selectedId ? this.cards.get(this.selectedId) : undefined;
    if (!mesh) {
      return;
    }
    mesh.group.position.add(delta);
    this.emitTransform(mesh);
  }

  moveSelectedToNormalized(normalized: { x: number; y: number; z?: number }): void {
    const mesh = this.selectedId ? this.cards.get(this.selectedId) : undefined;
    if (!mesh) {
      return;
    }

    const worldPosition = mesh.group.getWorldPosition(new THREE.Vector3());
    const cameraDirection = this.camera.getWorldDirection(new THREE.Vector3());
    this.dragPlane.setFromNormalAndCoplanarPoint(cameraDirection, worldPosition);
    this.pointer.set(normalized.x * 2 - 1, -(normalized.y * 2 - 1));
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragIntersection)) {
      const nextLocalPosition = this.sceneRoot.worldToLocal(this.dragIntersection.clone());
      if (typeof normalized.z === 'number') {
        nextLocalPosition.z += normalized.z;
      }
      mesh.group.position.copy(nextLocalPosition);
      this.emitTransform(mesh);
    }
  }

  adjustSelectedDepth(delta: number): void {
    const mesh = this.selectedId ? this.cards.get(this.selectedId) : undefined;
    if (!mesh) {
      return;
    }
    mesh.group.position.z = clamp(mesh.group.position.z + delta, -14, 4);
    this.emitTransform(mesh);
  }

  rotateSelected(deltaRadians: number): void {
    const mesh = this.selectedId ? this.cards.get(this.selectedId) : undefined;
    if (!mesh) {
      return;
    }
    mesh.group.rotation.z += deltaRadians;
    this.emitTransform(mesh);
  }

  scaleSelected(delta: number): void {
    const mesh = this.selectedId ? this.cards.get(this.selectedId) : undefined;
    if (!mesh) {
      return;
    }
    const scale = clamp(mesh.group.scale.x + delta, 0.2, 7);
    mesh.group.scale.setScalar(scale);
    this.emitTransform(mesh);
  }

  resetSelectedRotation(): void {
    const mesh = this.selectedId ? this.cards.get(this.selectedId) : undefined;
    if (!mesh) {
      return;
    }
    mesh.group.rotation.set(0, 0, 0);
    this.emitTransform(mesh);
  }

  addSceneSpin(velocity: { x: number; y: number }): void {
    this.motion.addSpin(new THREE.Vector2(velocity.x, velocity.y));
  }

  stopMotion(): void {
    this.motion.stop();
  }

  getCameraSnapshot(): WorkspaceCameraSnapshot {
    return cameraSnapshotFromVectors(this.camera.position, this.motion.currentLookAt, this.motion.zoom);
  }

  private animate = (): void => {
    const delta = Math.min(this.clock.getDelta(), 0.05);

    const animSpeed = 2.4;
    for (const [id, anim] of this.deletingCards) {
      anim.progress += delta * animSpeed;
      if (anim.progress >= 1) {
        this.cardRoot.remove(anim.mesh.group);
        anim.mesh.dispose();
        this.deletingCards.delete(id);
        this.callbacks.onDelete?.(id);
      } else {
        const t = anim.progress;
        const ease = t * t; 
        anim.mesh.group.position.lerpVectors(anim.startPosition, this.trashBinPosition, ease);
        
        const currentScale = anim.startScale * (1 - ease);
        anim.mesh.group.scale.setScalar(currentScale);
        
        anim.mesh.group.rotation.z = anim.startRotation.z + ease * Math.PI * 2.5;
        anim.mesh.group.rotation.x = anim.startRotation.x + ease * Math.PI * 1.5;
      }
    }

    for (const mesh of this.cards.values()) {
      mesh.tick(delta);
    }

    this.motion.update(this.camera, this.sceneRoot, delta);
    this.composerBundle.composer.render(delta);
    this.animationFrame = requestAnimationFrame(this.animate);
  };

  private setPointer(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -(((clientY - rect.top) / rect.height) * 2 - 1);
  }

  private resize(): void {
    const size = this.getSize();
    this.camera.aspect = size.x / size.y;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(size.x, size.y, false);
    this.composerBundle.composer.setSize(size.x, size.y);
    this.composerBundle.outlinePass.setSize(size.x, size.y);
    this.composerBundle.smaaPass.setSize(size.x * this.renderer.getPixelRatio(), size.y * this.renderer.getPixelRatio());
  }

  private getSize(): THREE.Vector2 {
    return new THREE.Vector2(
      Math.max(1, this.container.clientWidth || window.innerWidth),
      Math.max(1, this.container.clientHeight || window.innerHeight),
    );
  }

  private emitTransform(mesh: PhotoCardMesh): void {
    this.callbacks.onTransform?.({
      id: mesh.group.userData.cardId,
      position: mesh.group.position.clone(),
      rotation: mesh.group.rotation.clone(),
      scale: mesh.group.scale.x,
    });
  }

  private refreshVisualState(): void {
    const outlined: THREE.Object3D[] = [];

    for (const [id, mesh] of this.cards) {
      const selected = id === this.selectedId;
      const hovered = id === this.hoveredId;
      mesh.setState({ selected, hovered });
      if (selected || hovered) {
        outlined.push(mesh.group);
      }
    }

    this.composerBundle.outlinePass.selectedObjects = outlined;
  }

  private createEnvironment(): void {
    const starGeometry = new THREE.BufferGeometry();
    const starCount = 900;
    const positions = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i += 1) {
      const radius = 18 + Math.random() * 22;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.58;
      positions[i * 3 + 2] = -Math.abs(radius * Math.cos(phi)) - 4;
    }

    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starMaterial = new THREE.PointsMaterial({
      color: '#f4f4f0',
      size: 0.018,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeometry, starMaterial);
    this.environmentRoot.add(stars);

    const particleGeometry = new THREE.BufferGeometry();
    const particleCount = 180;
    const particlePositions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i += 1) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 16;
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 9;
      particlePositions[i * 3 + 2] = -Math.random() * 14;
    }

    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMaterial = new THREE.PointsMaterial({
      color: '#a855f7',
      size: 0.012,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    this.environmentRoot.add(new THREE.Points(particleGeometry, particleMaterial));
  }
}
