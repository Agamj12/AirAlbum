import * as THREE from 'three';
import type { PhotoCard } from '../../types/photo';

const CARD_HEIGHT = 1.12;
const BORDER_SIZE = 0.052;
const SHADOW_OFFSET = 0.055;

export class PhotoCardMesh {
  readonly group = new THREE.Group();
  readonly imageMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly borderMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly shadowMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly starMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private texture?: THREE.Texture;
  private textureUrl?: string;
  private baseScale = 1;
  private currentScaleFactor = 1;
  private targetScaleFactor = 1;
  private currentZOffset = 0;
  private targetZOffset = 0;

  constructor(card: PhotoCard, textureLoader: THREE.TextureLoader, anisotropy: number) {
    const dimensions = getCardDimensions(card.aspectRatio);

    this.group.name = `PhotoCard:${card.name}`;
    this.group.userData.cardId = card.id;

    this.borderMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(dimensions.width + BORDER_SIZE, dimensions.height + BORDER_SIZE),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.96,
        toneMapped: false,
      }),
    );
    this.borderMesh.position.z = -0.012;
    this.borderMesh.userData.cardId = card.id;

    this.shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(dimensions.width + BORDER_SIZE * 3.2, dimensions.height + BORDER_SIZE * 3.2),
      new THREE.MeshBasicMaterial({
        color: '#000000',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    this.shadowMesh.position.set(SHADOW_OFFSET, -SHADOW_OFFSET, -0.045);
    this.shadowMesh.userData.cardId = card.id;

    this.imageMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(dimensions.width, dimensions.height),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        toneMapped: false,
      }),
    );
    this.imageMesh.position.z = 0.002;
    this.imageMesh.userData.cardId = card.id;

    const starCanvas = document.createElement('canvas');
    starCanvas.width = 64;
    starCanvas.height = 64;
    const starCtx = starCanvas.getContext('2d')!;
    starCtx.fillStyle = 'rgba(0,0,0,0)';
    starCtx.fillRect(0, 0, 64, 64);
    starCtx.fillStyle = '#f59e0b';
    drawStarHelper(starCtx, 32, 32, 5, 22, 9);
    const starTexture = new THREE.CanvasTexture(starCanvas);

    this.starMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.18),
      new THREE.MeshBasicMaterial({
        map: starTexture,
        transparent: true,
        opacity: card.starred ? 1 : 0,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    this.starMesh.position.set(dimensions.width / 2 - 0.12, dimensions.height / 2 - 0.12, 0.005);
    this.starMesh.userData.cardId = card.id;

    this.group.add(this.shadowMesh, this.borderMesh, this.imageMesh, this.starMesh);
    this.setTexture(card.imageUrl, textureLoader, anisotropy);
    this.update(card);
  }

  update(card: PhotoCard): void {
    this.group.position.copy(card.position);
    this.group.rotation.copy(card.rotation);
    this.baseScale = card.scale;
    this.group.scale.setScalar(this.baseScale * this.currentScaleFactor);
    this.group.userData.cardId = card.id;
    this.imageMesh.userData.cardId = card.id;
    this.borderMesh.userData.cardId = card.id;
    this.shadowMesh.userData.cardId = card.id;
    this.starMesh.material.opacity = card.starred ? 1 : 0;
  }

  setState({ selected, hovered }: { selected: boolean; hovered: boolean }): void {
    this.borderMesh.material.color.set(selected ? '#a855f7' : hovered ? '#d8b4fe' : '#ffffff');
    this.borderMesh.material.opacity = selected ? 1.0 : hovered ? 0.98 : 0.93;
    this.shadowMesh.material.opacity = selected ? 0.45 : hovered ? 0.38 : 0.3;

    this.targetScaleFactor = hovered ? 1.08 : 1.0;
    this.targetZOffset = hovered ? 0.28 : selected ? 0.14 : 0.0;
  }

  tick(delta: number): void {
    const lerpFactor = Math.min(delta * 14, 1.0);
    this.currentScaleFactor += (this.targetScaleFactor - this.currentScaleFactor) * lerpFactor;
    this.currentZOffset += (this.targetZOffset - this.currentZOffset) * lerpFactor;

    this.group.scale.setScalar(this.baseScale * this.currentScaleFactor);

    this.imageMesh.position.z = 0.002 + this.currentZOffset;
    this.borderMesh.position.z = -0.012 + this.currentZOffset;
    this.shadowMesh.position.z = -0.045 + this.currentZOffset;
    this.starMesh.position.z = 0.005 + this.currentZOffset;
  }

  dispose(): void {
    this.imageMesh.geometry.dispose();
    this.borderMesh.geometry.dispose();
    this.shadowMesh.geometry.dispose();
    this.starMesh.geometry.dispose();
    this.imageMesh.material.dispose();
    this.borderMesh.material.dispose();
    this.shadowMesh.material.dispose();
    this.starMesh.material.map?.dispose();
    this.starMesh.material.dispose();
    this.texture?.dispose();
  }

  private setTexture(imageUrl: string, textureLoader: THREE.TextureLoader, anisotropy: number): void {
    if (this.textureUrl === imageUrl) {
      return;
    }

    this.texture?.dispose();
    this.textureUrl = imageUrl;
    this.texture = textureLoader.load(imageUrl);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = anisotropy;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.imageMesh.material.map = this.texture;
    this.imageMesh.material.needsUpdate = true;
  }
}

function getCardDimensions(aspectRatio: number): { width: number; height: number } {
  if (aspectRatio >= 1) {
    return { width: CARD_HEIGHT * aspectRatio, height: CARD_HEIGHT };
  }

  return { width: CARD_HEIGHT, height: CARD_HEIGHT / aspectRatio };
}

function drawStarHelper(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerRadius: number, innerRadius: number) {
  let rot = (Math.PI / 2) * 3;
  let x = cx;
  let y = cy;
  const step = Math.PI / spikes;

  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    x = cx + Math.cos(rot) * outerRadius;
    y = cy + Math.sin(rot) * outerRadius;
    ctx.lineTo(x, y);
    rot += step;

    x = cx + Math.cos(rot) * innerRadius;
    y = cy + Math.sin(rot) * innerRadius;
    ctx.lineTo(x, y);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
  ctx.fill();
}
