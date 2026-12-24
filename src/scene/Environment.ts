import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LIGHTING_CONFIG, RENDERER_CONFIG, SCENE_CONFIG } from '../config';

export class Environment {
  readonly keyLight: THREE.DirectionalLight;
  readonly fillLight: THREE.DirectionalLight;
  readonly rimLight: THREE.DirectionalLight;
  readonly floor: THREE.Mesh;
  readonly grid: THREE.GridHelper;

  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envRenderTarget: THREE.WebGLRenderTarget;

  constructor(private readonly scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    // Procedural IBL so PBR materials look crisp without external HDR files
    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.envRenderTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = LIGHTING_CONFIG.environmentIntensity;

    // 3-point studio lighting
    this.keyLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.keyLightColor,
      LIGHTING_CONFIG.keyLightIntensity,
    );
    this.keyLight.position.set(...LIGHTING_CONFIG.keyLightPosition);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(RENDERER_CONFIG.shadowMapSize, RENDERER_CONFIG.shadowMapSize);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 25;
    const d = 5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.fillLightColor,
      LIGHTING_CONFIG.fillLightIntensity,
    );
    this.fillLight.position.set(...LIGHTING_CONFIG.fillLightPosition);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.rimLightColor,
      LIGHTING_CONFIG.rimLightIntensity,
    );
    this.rimLight.position.set(...LIGHTING_CONFIG.rimLightPosition);
    this.scene.add(this.rimLight);

    // Subtle matte studio floor
    const floorGeo = new THREE.CircleGeometry(18, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#171a22',
      roughness: 0.92,
      metalness: 0.05,
    });
    this.floor = new THREE.Mesh(floorGeo, floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.floor.visible = SCENE_CONFIG.showFloor;
    this.scene.add(this.floor);

    // Subtle reference grid
    this.grid = new THREE.GridHelper(16, 16, 0x3b4254, 0x222633);
    this.grid.position.y = 0.002;
    const gridMaterials = Array.isArray(this.grid.material)
      ? this.grid.material
      : [this.grid.material];
    for (const mat of gridMaterials) {
      mat.transparent = true;
      mat.opacity = 0.45;
    }
    this.grid.visible = SCENE_CONFIG.showGrid;
    this.scene.add(this.grid);
  }

  dispose(): void {
    this.scene.environment = null;
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();

    this.floor.geometry.dispose();
    if (this.floor.material instanceof THREE.Material) {
      this.floor.material.dispose();
    }

    this.grid.geometry.dispose();
    const gridMaterials = Array.isArray(this.grid.material)
      ? this.grid.material
      : [this.grid.material];
    for (const mat of gridMaterials) {
      mat.dispose();
    }

    this.scene.remove(this.keyLight, this.fillLight, this.rimLight, this.floor, this.grid);
  }

  setEnvironment(
    texture: THREE.Texture | null,
    intensity: number = LIGHTING_CONFIG.environmentIntensity,
  ): void {
    const environment = texture ?? this.envRenderTarget.texture;
    if (this.scene.environment !== environment) this.scene.environment = environment;
    this.scene.environmentIntensity = intensity;
  }

  setShadowQuality(enabled: boolean, mapSize: number): void {
    if (this.keyLight.shadow.mapSize.x !== mapSize || this.keyLight.shadow.mapSize.y !== mapSize) {
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
      this.keyLight.shadow.mapSize.set(mapSize, mapSize);
    }
    this.keyLight.castShadow = enabled;
    this.keyLight.shadow.needsUpdate = true;
  }
}
