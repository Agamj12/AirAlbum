import * as THREE from 'three';
import { clamp, damp } from '../../utils/math';

export class SceneMotion {
  readonly targetCameraPosition = new THREE.Vector3(0, 0, 9);
  readonly targetLookAt = new THREE.Vector3(0, 0, -2.2);
  readonly currentLookAt = new THREE.Vector3(0, 0, -2.2);
  readonly spinVelocity = new THREE.Vector2();
  zoom = 1;

  update(camera: THREE.PerspectiveCamera, root: THREE.Group, delta: number): void {
    camera.position.x = damp(camera.position.x, this.targetCameraPosition.x, 8, delta);
    camera.position.y = damp(camera.position.y, this.targetCameraPosition.y, 8, delta);
    camera.position.z = damp(camera.position.z, this.targetCameraPosition.z, 8, delta);

    this.currentLookAt.x = damp(this.currentLookAt.x, this.targetLookAt.x, 8, delta);
    this.currentLookAt.y = damp(this.currentLookAt.y, this.targetLookAt.y, 8, delta);
    this.currentLookAt.z = damp(this.currentLookAt.z, this.targetLookAt.z, 8, delta);
    camera.lookAt(this.currentLookAt);

    root.rotation.y += this.spinVelocity.x * delta;
    root.rotation.x += this.spinVelocity.y * delta;
    root.rotation.x = clamp(root.rotation.x, -0.72, 0.72);
    this.spinVelocity.multiplyScalar(Math.pow(0.88, delta * 60));

    if (this.spinVelocity.lengthSq() < 0.00001) {
      this.spinVelocity.set(0, 0);
    }
  }

  zoomBy(delta: number): void {
    this.zoom = clamp(this.zoom + delta, 0.42, 2.8);
    this.targetCameraPosition.z = 9 / this.zoom;
  }

  focus(worldPosition: THREE.Vector3): void {
    this.targetLookAt.copy(worldPosition);
    this.targetCameraPosition.set(worldPosition.x * 0.45, worldPosition.y * 0.45, worldPosition.z + 6.2);
    this.targetCameraPosition.z = clamp(this.targetCameraPosition.z, 2.6, 11);
  }

  addSpin(velocity: THREE.Vector2): void {
    this.spinVelocity.add(velocity);
    this.spinVelocity.clampLength(0, 4.2);
  }

  rotateBy(delta: THREE.Vector2, root: THREE.Group): void {
    root.rotation.y += delta.x;
    root.rotation.x = clamp(root.rotation.x + delta.y, -0.72, 0.72);
  }

  stop(): void {
    this.spinVelocity.set(0, 0);
  }
}
