import * as THREE from 'three';
import { RENDERER_CONFIG, SCENE_CONFIG } from '../config';
import { Camera } from './Camera';
import { Renderer } from './Renderer';
import { Resources } from './Resources';
import { Sizes } from './Sizes';
import { Time } from './Time';
import { Environment } from '../scene/Environment';
import { Debug } from '../scene/Debug';
import { StarterModel, type SceneModel } from '../scene/Model';

export class Experience {
  readonly scene = new THREE.Scene();
  private readonly defaultBackground = new THREE.Color(SCENE_CONFIG.background);
  readonly sizes: Sizes;
  readonly time: Time;
  readonly camera: Camera;
  readonly renderer: Renderer;
  readonly resources: Resources;
  readonly environment: Environment;
  readonly debug: Debug;

  private model: SceneModel;
  private readonly cleanupResize: () => void;
  private readonly cleanupTick: () => void;

  constructor(canvas: HTMLCanvasElement, initialModel: SceneModel = new StarterModel()) {
    this.scene.background = this.defaultBackground;
    this.scene.fog = null;

    this.sizes = new Sizes();
    this.time = new Time();
    this.camera = new Camera(canvas, this.sizes);
    this.renderer = new Renderer(canvas, this.sizes);
    this.resources = new Resources();
    this.environment = new Environment(this.scene, this.renderer.instance);

    this.model = initialModel;
    this.scene.add(this.model.root);
    this.syncModelAppearance();

    this.debug = new Debug({
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      time: this.time,
      environment: this.environment,
      getModel: () => this.model,
    });

    this.cleanupResize = this.sizes.onResize(() => this.resize());
    this.cleanupTick = this.time.onTick((delta, elapsed) => this.update(delta, elapsed));
    this.time.start();
  }

  /**
   * Cleanly swaps the active model in the scene and disposes the previous one.
   */
  setModel(nextModel: SceneModel): void {
    this.scene.remove(this.model.root);
    this.scene.background = this.defaultBackground;
    this.environment.setEnvironment(null);
    this.model.dispose();

    this.model = nextModel;
    this.scene.add(this.model.root);
    this.syncModelAppearance();
  }

  resetCamera(): void {
    this.camera.reset();
  }

  setCameraView(
    position: readonly [number, number, number],
    target: readonly [number, number, number],
  ): void {
    this.camera.setView(position, target);
  }

  toggleInspector(): void {
    this.debug.toggle();
  }

  togglePause(): void {
    this.time.paused = !this.time.paused;
  }

  setGraphicsPerformance(
    renderScale: number,
    shadowMapSize: number,
    shadowsEnabled: boolean,
  ): void {
    this.renderer.setRenderScale(renderScale);
    this.environment.setShadowQuality(shadowsEnabled, shadowMapSize);
  }

  resetGraphicsPerformance(): void {
    this.setGraphicsPerformance(1, RENDERER_CONFIG.shadowMapSize, true);
  }

  private resize(): void {
    this.camera.resize();
    this.renderer.resize();
  }

  private update(delta: number, elapsed: number): void {
    this.syncModelAppearance();
    this.model.update(delta, elapsed);
    this.camera.update();
    this.renderer.render(this.scene, this.camera.instance);
  }

  dispose(): void {
    this.cleanupResize();
    this.cleanupTick();
    this.time.dispose();
    this.sizes.dispose();

    this.scene.remove(this.model.root);
    this.scene.background = this.defaultBackground;
    this.environment.setEnvironment(null);
    this.model.dispose();

    this.environment.dispose();
    this.debug.dispose();
    this.camera.dispose();
    this.renderer.dispose();
  }

  private syncModelAppearance(): void {
    const background = this.model.background ?? this.defaultBackground;
    if (this.scene.background !== background) this.scene.background = background;
    this.environment.setEnvironment(
      this.model.environment ?? null,
      this.model.environmentIntensity,
    );
  }
}
