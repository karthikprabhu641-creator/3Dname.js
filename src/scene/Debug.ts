import * as THREE from 'three';
import GUI from 'lil-gui';
import { LIGHTING_CONFIG, RENDERER_CONFIG, SCENE_CONFIG } from '../config';
import type { Camera } from '../core/Camera';
import type { Renderer } from '../core/Renderer';
import type { Time } from '../core/Time';
import type { Environment } from './Environment';
import type { SceneModel } from './Model';

interface DebugTargets {
  scene: THREE.Scene;
  camera: Camera;
  renderer: Renderer;
  time: Time;
  environment: Environment;
  getModel: () => SceneModel;
}

export class Debug {
  readonly gui: GUI;

  constructor(targets: DebugTargets) {
    this.gui = new GUI({ title: 'Inspector' });

    const state = {
      background: SCENE_CONFIG.background,
      showGrid: SCENE_CONFIG.showGrid,
      showFloor: SCENE_CONFIG.showFloor,
      exposure: RENDERER_CONFIG.toneMappingExposure,
      envIntensity: LIGHTING_CONFIG.environmentIntensity,
      keyIntensity: LIGHTING_CONFIG.keyLightIntensity,
      fillIntensity: LIGHTING_CONFIG.fillLightIntensity,
      rimIntensity: LIGHTING_CONFIG.rimLightIntensity,
      autoRotate: SCENE_CONFIG.autoRotate,
      paused: SCENE_CONFIG.paused,
      wireframe: SCENE_CONFIG.wireframe,
      resetCamera: () => targets.camera.reset(),
    };

    const sceneFolder = this.gui.addFolder('Scene');
    sceneFolder.addColor(state, 'background').name('Background').onChange((hex: string) => {
      targets.scene.background = new THREE.Color(hex);
      if (targets.scene.fog instanceof THREE.Fog) {
        targets.scene.fog.color.set(hex);
      }
      document.documentElement.style.setProperty('--bg', hex);
    });
    sceneFolder.add(state, 'showFloor').name('Show Floor').onChange((visible: boolean) => {
      targets.environment.floor.visible = visible;
    });
    sceneFolder.add(state, 'showGrid').name('Show Grid').onChange((visible: boolean) => {
      targets.environment.grid.visible = visible;
    });

    const lightingFolder = this.gui.addFolder('Lighting');
    lightingFolder.add(state, 'exposure', 0.2, 2.5, 0.05).name('Exposure').onChange((v: number) => {
      targets.renderer.instance.toneMappingExposure = v;
    });
    lightingFolder.add(state, 'envIntensity', 0, 2.5, 0.05).name('IBL Intensity').onChange((v: number) => {
      targets.scene.environmentIntensity = v;
    });
    lightingFolder.add(state, 'keyIntensity', 0, 6, 0.1).name('Key Light').onChange((v: number) => {
      targets.environment.keyLight.intensity = v;
    });
    lightingFolder.add(state, 'fillIntensity', 0, 4, 0.1).name('Fill Light').onChange((v: number) => {
      targets.environment.fillLight.intensity = v;
    });
    lightingFolder.add(state, 'rimIntensity', 0, 4, 0.1).name('Rim Light').onChange((v: number) => {
      targets.environment.rimLight.intensity = v;
    });

    const modelFolder = this.gui.addFolder('Model & Camera');
    modelFolder.add(state, 'paused').name('Pause Animation').onChange((paused: boolean) => {
      targets.time.paused = paused;
    });
    modelFolder.add(state, 'wireframe').name('Wireframe').onChange((enabled: boolean) => {
      targets.getModel().setWireframe(enabled);
    });
    modelFolder.add(state, 'autoRotate').name('Auto Rotate').onChange((enabled: boolean) => {
      targets.camera.controls.autoRotate = enabled;
    });
    modelFolder.add(state, 'resetCamera').name('Reset Camera');

    // Keep the inspector compact by default
    this.gui.hide();
  }

  toggle(): void {
    this.gui.show(this.gui._hidden);
  }

  dispose(): void {
    this.gui.destroy();
  }
}
