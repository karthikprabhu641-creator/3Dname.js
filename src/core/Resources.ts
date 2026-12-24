import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

/**
 * Centralized asset loader wrapper for GLTF/GLB models, textures, and HDR environments.
 * Add files to `public/models/` or `public/env/` and load them via these helpers.
 */
export class Resources {
  readonly manager = new THREE.LoadingManager();
  private readonly gltfLoader: GLTFLoader;
  private readonly textureLoader: THREE.TextureLoader;
  private readonly rgbeLoader: RGBELoader;

  constructor() {
    this.gltfLoader = new GLTFLoader(this.manager);
    this.textureLoader = new THREE.TextureLoader(this.manager);
    this.rgbeLoader = new RGBELoader(this.manager);
  }

  loadGLTF(url: string): Promise<GLTF> {
    return this.gltfLoader.loadAsync(url);
  }

  async loadTexture(url: string, isSRGB = true): Promise<THREE.Texture> {
    const texture = await this.textureLoader.loadAsync(url);
    texture.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  async loadHDR(url: string): Promise<THREE.DataTexture> {
    const hdr = await this.rgbeLoader.loadAsync(url);
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    return hdr;
  }
}
