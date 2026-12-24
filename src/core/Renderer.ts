import * as THREE from 'three';
import { RENDERER_CONFIG } from '../config';
import type { Sizes } from './Sizes';

export class Renderer {
  readonly instance: THREE.WebGLRenderer;
  private renderScale = 1;

  constructor(canvas: HTMLCanvasElement, private readonly sizes: Sizes) {
    this.instance = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });

    this.instance.toneMapping = THREE.ACESFilmicToneMapping;
    this.instance.toneMappingExposure = RENDERER_CONFIG.toneMappingExposure;
    this.instance.outputColorSpace = THREE.SRGBColorSpace;
    this.instance.shadowMap.enabled = true;
    this.instance.shadowMap.type = THREE.PCFSoftShadowMap;

    this.resize();
  }

  resize(): void {
    this.instance.setSize(this.sizes.width, this.sizes.height, false);
    this.instance.setPixelRatio(Math.min(this.sizes.pixelRatio * this.renderScale, 2.5));
  }

  setRenderScale(scale: number): void {
    this.renderScale = THREE.MathUtils.clamp(scale, 0.5, 1.25);
    this.resize();
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.instance.render(scene, camera);
  }

  dispose(): void {
    this.instance.dispose();
  }
}
