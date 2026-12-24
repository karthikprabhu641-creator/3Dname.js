import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CAMERA_CONFIG, SCENE_CONFIG } from '../config';
import type { Sizes } from './Sizes';

export class Camera {
  readonly instance: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;

  constructor(canvas: HTMLCanvasElement, private readonly sizes: Sizes) {
    this.instance = new THREE.PerspectiveCamera(
      CAMERA_CONFIG.fov,
      this.sizes.width / this.sizes.height,
      CAMERA_CONFIG.near,
      CAMERA_CONFIG.far,
    );
    this.instance.position.set(...CAMERA_CONFIG.initialPosition);

    this.controls = new OrbitControls(this.instance, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = CAMERA_CONFIG.dampingFactor;
    this.controls.minDistance = CAMERA_CONFIG.minDistance;
    this.controls.maxDistance = CAMERA_CONFIG.maxDistance;
    this.controls.maxPolarAngle = CAMERA_CONFIG.maxPolarAngle;
    this.controls.autoRotate = SCENE_CONFIG.autoRotate;
    this.controls.autoRotateSpeed = SCENE_CONFIG.autoRotateSpeed;
    this.controls.target.set(...CAMERA_CONFIG.initialTarget);
    this.controls.update();
  }

  reset(): void {
    this.instance.position.set(...CAMERA_CONFIG.initialPosition);
    this.controls.target.set(...CAMERA_CONFIG.initialTarget);
    this.controls.update();
  }

  setView(
    position: readonly [number, number, number],
    target: readonly [number, number, number],
  ): void {
    this.controls.reset();
    this.instance.position.set(...position);
    this.controls.target.set(...target);
    this.controls.update();
  }

  resize(): void {
    this.instance.aspect = this.sizes.width / this.sizes.height;
    this.instance.updateProjectionMatrix();
  }

  update(): void {
    this.controls.update();
  }

  dispose(): void {
    this.controls.dispose();
  }
}
