import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import type { SceneModel } from './Model';

interface WindUniforms {
  time: { value: number };
  strength: { value: number };
}

interface RockPlacement {
  matrix: THREE.Matrix4;
  color: THREE.Color;
}

export type TreeGraphicsQuality = 'low' | 'mid' | 'high' | 'ultra';

interface TreeGraphicsPreset {
  grassInstances: number;
  shadowMapSize: number;
  anisotropy: number;
  renderScale: number;
  shadowsEnabled: boolean;
}

export const TREE_GRAPHICS_PRESETS: Record<TreeGraphicsQuality, TreeGraphicsPreset> = {
  low: {
    grassInstances: 450,
    shadowMapSize: 512,
    anisotropy: 2,
    renderScale: 0.7,
    shadowsEnabled: false,
  },
  mid: {
    grassInstances: 1100,
    shadowMapSize: 1024,
    anisotropy: 4,
    renderScale: 0.85,
    shadowsEnabled: true,
  },
  high: {
    grassInstances: 2100,
    shadowMapSize: 2048,
    anisotropy: 8,
    renderScale: 1,
    shadowsEnabled: true,
  },
  ultra: {
    grassInstances: 3000,
    shadowMapSize: 4096,
    anisotropy: 16,
    renderScale: 1,
    shadowsEnabled: true,
  },
};

const MAX_GRASS_INSTANCES = TREE_GRAPHICS_PRESETS.ultra.grassInstances;
const GRASS_VARIANTS = new Set([
  'grass_medium_01_small_a_LOD0',
  'grass_medium_01_small_b_LOD0',
  'grass_medium_01_tall_a_LOD0',
  'grass_medium_01_tall_b_LOD0',
  'grass_medium_01_tall_c_LOD0',
]);
const DISTANT_GRASS_VARIANTS = new Set([
  'grass_medium_01_small_a_LOD0',
  'grass_medium_01_tall_a_LOD0',
]);
const FULL_DETAIL_GRASS_RADIUS = 12;
const TREE_SHADOW_REFRESH_INTERVAL = 0.1;
const GROUND_Y = -0.07;
const TREE_URL = '/models/wind-tree/island_tree_02_2k.gltf';
const GRASS_URL = '/models/wind-tree/grass/grass_medium_01_1k.gltf';
const SKY_URL = '/textures/wind-tree/sunflowers-sky_1k.hdr';

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function loadTexture(
  path: string,
  colorTexture: boolean,
  repeat: number,
  textures: Set<THREE.Texture>,
): THREE.Texture {
  const texture = new THREE.TextureLoader().load(
    path,
    undefined,
    undefined,
    () => console.error(`Could not load tree-scene texture: ${path}`),
  );
  texture.colorSpace = colorTexture ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 16;
  textures.add(texture);
  return texture;
}

function includeUv2(geometry: THREE.BufferGeometry): void {
  const uv = geometry.getAttribute('uv');
  if (uv) geometry.setAttribute('uv2', uv.clone());
}

function addWindToMaterial(
  material: THREE.MeshStandardMaterial,
  uniforms: WindUniforms,
  bend: number,
  windHeight: number,
): void {
  const originalCompile = material.onBeforeCompile;
  const originalCacheKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    originalCompile.call(material, shader, renderer);
    shader.uniforms.uWindTime = uniforms.time;
    shader.uniforms.uWindStrength = uniforms.strength;
    shader.uniforms.uWindHeight = { value: windHeight };
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
       uniform float uWindTime;
       uniform float uWindStrength;
       uniform float uWindHeight;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float windWeight = smoothstep(0.08, 0.94, position.y / max(uWindHeight, 0.001));
       float windPhase = position.x * 0.91 + position.z * 1.27;
       float windWave = sin(uWindTime * 1.45 + windPhase)
         + 0.32 * sin(uWindTime * 2.2 - windPhase * 1.7 + position.y);
       transformed.x += windWave * uWindStrength * ${bend.toFixed(3)} * windWeight;
       transformed.z += windWave * uWindStrength * ${bend.toFixed(3)} * 0.3 * windWeight;`,
    );
  };
  material.customProgramCacheKey = () =>
    `${originalCacheKey()}-tree-wind-${bend}-${windHeight}`;
  material.needsUpdate = true;
}

function makeRockGeometry(seed: number): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 3);
  const positions = geometry.getAttribute('position');

  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const irregularity =
      Math.sin((x + seed) * 9.3 + y * 4.7) * 0.045 +
      Math.sin((z - seed) * 13.1 - x * 3.2) * 0.032;
    const scale = 0.88 + irregularity;
    positions.setXYZ(i, x * scale, y * scale * 0.78, z * scale);
  }

  positions.needsUpdate = true;
  includeUv2(geometry);
  geometry.computeVertexNormals();
  return geometry;
}

function disposeObject(object: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    geometries.add(child.geometry);
    const meshMaterials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of meshMaterials) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });

  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}

export class TreeModel implements SceneModel {
  readonly root = new THREE.Group();
  background: THREE.Texture | null = null;
  environment: THREE.Texture | null = null;
  readonly environmentIntensity = 0.8;

  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly textures = new Set<THREE.Texture>();
  private readonly grassMeshes: Array<{
    near: THREE.InstancedMesh;
    distant: THREE.InstancedMesh;
    nearRatio: number;
  }> = [];
  private readonly treeRoot = new THREE.Group();
  private readonly windUniforms: WindUniforms = {
    time: { value: 0 },
    strength: { value: 0 },
  };
  private sunlight: THREE.DirectionalLight | null = null;
  private lastShadowRefresh = 0;
  private graphicsQuality: TreeGraphicsQuality;
  private disposed = false;

  constructor(graphicsQuality: TreeGraphicsQuality = 'high') {
    this.graphicsQuality = graphicsQuality;
    this.root.name = 'WindTree';
    this.treeRoot.name = 'WindTreeAsset';
    this.root.add(this.treeRoot);
    this.addLighting();
    this.addGround();
    this.loadGrass();
    this.addRocks();
    this.loadSky();
    this.loadTree();
    this.setGraphicsQuality(graphicsQuality);
  }

  update(_delta: number, elapsed: number): void {
    const gust = Math.max(0, Math.sin(elapsed * 0.27 + 0.6)) ** 4;
    this.windUniforms.time.value = elapsed;
    this.windUniforms.strength.value =
      0.38 + Math.sin(elapsed * 0.63) * 0.14 + gust * 0.4;
    this.treeRoot.rotation.z = Math.sin(elapsed * 0.54) * 0.0035;
    if (this.sunlight && elapsed - this.lastShadowRefresh >= TREE_SHADOW_REFRESH_INTERVAL) {
      this.sunlight.shadow.needsUpdate = true;
      this.lastShadowRefresh = elapsed;
    }
  }

  setWireframe(enabled: boolean): void {
    for (const material of this.materials) {
      if (material instanceof THREE.MeshStandardMaterial) material.wireframe = enabled;
    }
  }

  setGraphicsQuality(quality: TreeGraphicsQuality): void {
    this.graphicsQuality = quality;
    const preset = TREE_GRAPHICS_PRESETS[quality];

    for (const texture of this.textures) texture.anisotropy = preset.anisotropy;
    for (const grass of this.grassMeshes) {
      const nearCount = Math.round(preset.grassInstances * grass.nearRatio);
      grass.near.count = nearCount;
      grass.distant.count = preset.grassInstances - nearCount;
    }

    if (this.sunlight) {
      this.updateShadowQuality(this.sunlight, preset.shadowMapSize, preset.shadowsEnabled);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.background = null;
    this.environment = null;
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.root.clear();
  }

  private addLighting(): void {
    this.root.add(new THREE.HemisphereLight('#d9e9ff', '#514a35', 1.35));

    const sunPosition = new THREE.Vector3(-25, 22, -96);
    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 128;
    sunCanvas.height = 128;
    const context = sunCanvas.getContext('2d');
    if (!context) throw new Error('Could not create the sun glow texture');
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255, 242, 210, 0.72)');
    gradient.addColorStop(0.18, 'rgba(255, 227, 173, 0.28)');
    gradient.addColorStop(1, 'rgba(255, 218, 150, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);

    const glowTexture = new THREE.CanvasTexture(sunCanvas);
    glowTexture.colorSpace = THREE.SRGBColorSpace;
    this.textures.add(glowTexture);
    const glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sunGlow = new THREE.Sprite(glowMaterial);
    sunGlow.position.copy(sunPosition);
    sunGlow.scale.set(12, 12, 1);
    this.root.add(sunGlow);
    this.materials.add(glowMaterial);

    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#fff1c8', toneMapped: false }),
    );
    sun.name = 'Sun';
    sun.position.copy(sunPosition);
    this.root.add(sun);
    this.geometries.add(sun.geometry);
    this.materials.add(sun.material);

    const sunlight = new THREE.DirectionalLight('#fff0d3', 3.2);
    sunlight.position.set(-5.5, 10, 5);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(2048, 2048);
    sunlight.shadow.camera.near = 0.5;
    sunlight.shadow.camera.far = 60;
    sunlight.shadow.camera.left = -24;
    sunlight.shadow.camera.right = 24;
    sunlight.shadow.camera.top = 24;
    sunlight.shadow.camera.bottom = -24;
    sunlight.shadow.bias = -0.00025;
    sunlight.shadow.normalBias = 0.025;
    this.sunlight = sunlight;
    this.root.add(sunlight);

    this.root.add(new THREE.DirectionalLight('#c9dded', 0.45));
  }

  private addGround(): void {
    const map = loadTexture('/textures/wind-tree/grass_ground_diff_1k.jpg', true, 80, this.textures);
    const normalMap = loadTexture(
      '/textures/wind-tree/grass_ground_nor_gl_1k.jpg',
      false,
      80,
      this.textures,
    );
    const armMap = loadTexture('/textures/wind-tree/grass_ground_arm_1k.jpg', false, 80, this.textures);
    const geometry = new THREE.CircleGeometry(140, 192);
    includeUv2(geometry);

    const material = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: armMap,
      aoMap: armMap,
      color: '#829957',
      roughness: 0.95,
      metalness: 0,
    });
    const ground = new THREE.Mesh(geometry, material);
    ground.name = 'TexturedMeadow';
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = GROUND_Y;
    ground.receiveShadow = true;
    this.root.add(ground);
    this.geometries.add(geometry);
    this.materials.add(material);
  }

  private loadGrass(): void {
    new GLTFLoader().load(
      GRASS_URL,
      (gltf) => {
        if (this.disposed) {
          disposeObject(gltf.scene);
          return;
        }

        const grassScene = gltf.scene;
        grassScene.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(grassScene);
        const size = bounds.getSize(new THREE.Vector3());
        if (!Number.isFinite(size.y) || size.y <= 0) {
          console.error(`The grass asset has invalid bounds: ${GRASS_URL}`);
          disposeObject(grassScene);
          return;
        }

        const scale = 0.42 / size.y;
        const count = MAX_GRASS_INSTANCES;
        const random = seededRandom(43117);
        const dummy = new THREE.Object3D();
        const color = new THREE.Color();
        const nearMatrices: THREE.Matrix4[] = [];
        const nearColors: THREE.Color[] = [];
        const distantMatrices: THREE.Matrix4[] = [];
        const distantColors: THREE.Color[] = [];

        for (let i = 0; i < count; i += 1) {
          const angle = random() * Math.PI * 2;
          const radius = Math.sqrt(random()) * 22;
          dummy.position.set(Math.cos(angle) * radius, GROUND_Y, Math.sin(angle) * radius);
          dummy.rotation.y = random() * Math.PI * 2;
          dummy.scale.set(
            0.78 + random() * 0.48,
            0.8 + random() * 0.4,
            0.78 + random() * 0.48,
          );
          dummy.updateMatrix();
          const isNear = radius <= FULL_DETAIL_GRASS_RADIUS;
          (isNear ? nearMatrices : distantMatrices).push(dummy.matrix.clone());
          color.setHSL(0.23 + random() * 0.055, 0.18 + random() * 0.12, 0.72 + random() * 0.12);
          (isNear ? nearColors : distantColors).push(color.clone());
        }

        const grassGeometries = new Map<string, THREE.BufferGeometry>();
        const sourceMaterials = new Set<THREE.Material>();
        grassScene.traverse((child) => {
          if (!(child instanceof THREE.Mesh) || !GRASS_VARIANTS.has(child.name)) return;

          const geometry = child.geometry.clone();
          const meshTransform = child.matrixWorld.clone();
          meshTransform.setPosition(0, 0, 0);
          geometry.applyMatrix4(meshTransform);
          geometry.translate(0, -bounds.min.y, 0);
          geometry.scale(scale, scale, scale);
          includeUv2(geometry);
          grassGeometries.set(child.name, geometry);

          const meshMaterials = Array.isArray(child.material) ? child.material : [child.material];
          for (const material of meshMaterials) sourceMaterials.add(material);
        });

        const mergeVariants = (variants: Set<string>): THREE.BufferGeometry | null => {
          const selected: THREE.BufferGeometry[] = [];
          for (const variant of variants) {
            const geometry = grassGeometries.get(variant);
            if (!geometry) return null;
            selected.push(geometry);
          }
          return mergeGeometries(selected);
        };
        const fullDetailGeometry = mergeVariants(GRASS_VARIANTS);
        const distantGeometry = mergeVariants(DISTANT_GRASS_VARIANTS);
        for (const sourceGeometry of grassGeometries.values()) sourceGeometry.dispose();
        if (!fullDetailGeometry || !distantGeometry) {
          fullDetailGeometry?.dispose();
          distantGeometry?.dispose();
          console.error(`Could not combine realistic grass geometry: ${GRASS_URL}`);
          disposeObject(grassScene);
          return;
        }

        const [sourceMaterial] = sourceMaterials;
        if (sourceMaterials.size !== 1 || !(sourceMaterial instanceof THREE.MeshStandardMaterial)) {
          fullDetailGeometry.dispose();
          distantGeometry.dispose();
          console.error(`The grass asset has incompatible materials: ${GRASS_URL}`);
          disposeObject(grassScene);
          return;
        }

        const grassMaterial = sourceMaterial.clone();
        grassMaterial.side = THREE.DoubleSide;
        grassMaterial.alphaTest = 0;
        grassMaterial.transparent = false;
        grassMaterial.depthWrite = true;
        addWindToMaterial(grassMaterial, this.windUniforms, 0.075, size.y * scale);
        this.materials.add(grassMaterial);
        for (const value of Object.values(grassMaterial)) {
          if (value instanceof THREE.Texture) {
            value.anisotropy = TREE_GRAPHICS_PRESETS[this.graphicsQuality].anisotropy;
            this.textures.add(value);
          }
        }

        const createGrassMesh = (
          geometry: THREE.BufferGeometry,
          matrices: THREE.Matrix4[],
          colors: THREE.Color[],
        ): THREE.InstancedMesh => {
          this.geometries.add(geometry);
          const grass = new THREE.InstancedMesh(geometry, grassMaterial, matrices.length);
          matrices.forEach((matrix, index) => {
            grass.setMatrixAt(index, matrix);
            grass.setColorAt(index, colors[index]!);
          });
          grass.instanceMatrix.setUsage(THREE.StaticDrawUsage);
          if (grass.instanceColor) grass.instanceColor.setUsage(THREE.StaticDrawUsage);
          grass.castShadow = false;
          grass.receiveShadow = false;
          grass.computeBoundingSphere();
          this.root.add(grass);
          return grass;
        };

        const near = createGrassMesh(fullDetailGeometry, nearMatrices, nearColors);
        const distant = createGrassMesh(distantGeometry, distantMatrices, distantColors);
        const preset = TREE_GRAPHICS_PRESETS[this.graphicsQuality];
        const nearRatio = nearMatrices.length / count;
        const nearCount = Math.round(preset.grassInstances * nearRatio);
        near.count = nearCount;
        distant.count = preset.grassInstances - nearCount;
        this.grassMeshes.push({ near, distant, nearRatio });

        grassScene.traverse((child) => {
          if (child instanceof THREE.Mesh) child.geometry.dispose();
        });
      },
      undefined,
      (error) => console.error(`Could not load realistic grass: ${GRASS_URL}`, error),
    );
  }

  private updateShadowQuality(
    light: THREE.DirectionalLight,
    mapSize: number,
    enabled: boolean,
  ): void {
    if (light.shadow.mapSize.x !== mapSize || light.shadow.mapSize.y !== mapSize) {
      light.shadow.map?.dispose();
      light.shadow.map = null;
      light.shadow.mapSize.set(mapSize, mapSize);
    }
    light.castShadow = enabled;
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
  }

  private addRocks(): void {
    const map = loadTexture('/textures/wind-tree/rock_04_diff_1k.jpg', true, 2, this.textures);
    const normalMap = loadTexture(
      '/textures/wind-tree/rock_04_nor_gl_1k.jpg',
      false,
      2,
      this.textures,
    );
    const armMap = loadTexture('/textures/wind-tree/rock_04_arm_1k.jpg', false, 2, this.textures);
    const material = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: armMap,
      aoMap: armMap,
      roughness: 0.92,
      metalness: 0,
    });
    const geometries = [makeRockGeometry(0.7), makeRockGeometry(2.1), makeRockGeometry(4.3)];
    for (const geometry of geometries) this.geometries.add(geometry);

    const random = seededRandom(88491);
    const placements: RockPlacement[][] = geometries.map(() => []);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < 24; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = i < 10 ? 1.6 + random() * 2.6 : 4.5 + random() * 9;
      const size = i < 8 ? 0.18 + random() * 0.28 : 0.09 + random() * 0.16;
      const scaleX = size * (0.72 + random() * 0.58);
      const scaleY = size * (0.5 + random() * 0.38);
      const scaleZ = size * (0.76 + random() * 0.62);
      dummy.position.set(
        Math.cos(angle) * radius,
        GROUND_Y + scaleY * 0.72,
        Math.sin(angle) * radius,
      );
      dummy.rotation.set(random() * 0.3, random() * Math.PI * 2, random() * 0.3);
      dummy.scale.set(scaleX, scaleY, scaleZ);
      dummy.updateMatrix();
      color.setHSL(0.075 + random() * 0.08, 0.1 + random() * 0.16, 0.34 + random() * 0.14);
      placements[i % geometries.length]!.push({
        matrix: dummy.matrix.clone(),
        color: color.clone(),
      });
    }

    placements.forEach((rocks, index) => {
      const mesh = new THREE.InstancedMesh(geometries[index]!, material, rocks.length);
      rocks.forEach((rock, instance) => {
        mesh.setMatrixAt(instance, rock.matrix);
        mesh.setColorAt(instance, rock.color);
      });
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.StaticDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
    });
    this.materials.add(material);
  }

  private loadSky(): void {
    new RGBELoader().load(
      SKY_URL,
      (texture) => {
        if (this.disposed) {
          texture.dispose();
          return;
        }
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.LinearSRGBColorSpace;
        this.textures.add(texture);
        this.background = texture;
        this.environment = texture;
      },
      undefined,
      (error) => console.error(`Could not load tree-scene sky: ${SKY_URL}`, error),
    );
  }

  private loadTree(): void {
    new GLTFLoader().load(
      TREE_URL,
      (gltf) => {
        if (this.disposed) {
          disposeObject(gltf.scene);
          return;
        }

        const tree = gltf.scene;
        const bounds = new THREE.Box3().setFromObject(tree);
        const originalHeight = bounds.getSize(new THREE.Vector3()).y;
        if (!Number.isFinite(originalHeight) || originalHeight <= 0) {
          console.error(`The tree asset has invalid bounds: ${TREE_URL}`);
          disposeObject(tree);
          return;
        }

        const scale = 5.4 / originalHeight;
        tree.scale.setScalar(scale);
        tree.position.y = GROUND_Y - bounds.min.y * scale;
        tree.rotation.y = -0.24;
        tree.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          child.castShadow = true;
          child.receiveShadow = true;
          this.geometries.add(child.geometry);
          const meshMaterials = Array.isArray(child.material) ? child.material : [child.material];

          for (const material of meshMaterials) {
            this.materials.add(material);
            for (const value of Object.values(material)) {
              if (value instanceof THREE.Texture) {
                value.anisotropy = TREE_GRAPHICS_PRESETS[this.graphicsQuality].anisotropy;
                this.textures.add(value);
              }
            }

            if (!(material instanceof THREE.MeshStandardMaterial)) continue;
            const name = material.name.toLowerCase();
            if (name.includes('leaves')) {
              material.side = THREE.DoubleSide;
              material.alphaTest = 0.12;
              material.depthWrite = false;
              child.castShadow = false;
              addWindToMaterial(material, this.windUniforms, 0.075, originalHeight);
            } else if (name.includes('branches')) {
              addWindToMaterial(material, this.windUniforms, 0.022, originalHeight);
            }
          }
        });

        this.treeRoot.add(tree);
      },
      undefined,
      (error) => console.error(`Could not load the realistic tree asset: ${TREE_URL}`, error),
    );
  }
}
