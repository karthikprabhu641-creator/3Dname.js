import * as THREE from 'three';

export interface SceneModel {
  readonly root: THREE.Group;
  readonly background?: THREE.Texture | THREE.Color | null;
  readonly environment?: THREE.Texture | null;
  readonly environmentIntensity?: number;
  update(delta: number, elapsed: number): void;
  setWireframe(enabled: boolean): void;
  dispose(): void;
}

type Surface = 'rocky' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'ice';

interface PlanetSpec {
  surface: Surface;
  radius: number;
  size: number;
  texture: string;
  normalTexture?: string;
  orbitSpeed: number;
  spinSpeed: number;
  tilt: number;
  rings?: boolean;
  atmosphere?: boolean;
}

interface AnimatedPlanet {
  orbit: THREE.Group;
  body: THREE.Mesh;
  clouds?: THREE.Mesh;
  atmosphere?: THREE.Mesh;
  spinSpeed: number;
  orbitSpeed: number;
  phase: number;
}

const PLANETS: PlanetSpec[] = [
  { surface: 'rocky', radius: 1.65, size: 0.09, texture: '2k_mercury.jpg', orbitSpeed: 0.72, spinSpeed: 0.55, tilt: 0.02 },
  { surface: 'rocky', radius: 2.35, size: 0.14, texture: '2k_venus_surface.jpg', orbitSpeed: 0.52, spinSpeed: 0.32, tilt: 0.04, atmosphere: true },
  { surface: 'earth', radius: 3.15, size: 0.16, texture: '2k_earth_daymap.jpg', normalTexture: 'earth_normal_2048.jpg', orbitSpeed: 0.39, spinSpeed: 1.35, tilt: 0.41, atmosphere: true },
  { surface: 'mars', radius: 4.05, size: 0.13, texture: '2k_mars.jpg', orbitSpeed: 0.31, spinSpeed: 1.05, tilt: 0.44 },
  { surface: 'jupiter', radius: 5.85, size: 0.52, texture: '2k_jupiter.jpg', orbitSpeed: 0.17, spinSpeed: 1.9, tilt: 0.05 },
  { surface: 'saturn', radius: 8.0, size: 0.46, texture: '2k_saturn.jpg', orbitSpeed: 0.12, spinSpeed: 1.6, tilt: 0.47, rings: true },
  { surface: 'ice', radius: 10.1, size: 0.32, texture: '2k_uranus.jpg', orbitSpeed: 0.085, spinSpeed: 1.25, tilt: 1.71 },
  { surface: 'ice', radius: 12.0, size: 0.31, texture: '2k_neptune.jpg', orbitSpeed: 0.065, spinSpeed: 1.1, tilt: 0.49 },
];

const ATMOSPHERE_VERTEX_SHADER = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPosition = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const ATMOSPHERE_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    float rim = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 2.4);
    gl_FragColor = vec4(uColor, rim * 0.48);
  }
`;

function loadTexture(path: string, colorTexture = true): THREE.Texture {
  const url = `/textures/${path}`;
  const texture = new THREE.TextureLoader().load(
    url,
    undefined,
    undefined,
    () => console.error(`Could not load planetary texture: ${url}`),
  );
  texture.colorSpace = colorTexture ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 16;
  return texture;
}

function makeSunTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas for solar granulation');
  const image = context.createImageData(width, height);

  const smoothNoise = (u: number, v: number, scale: number): number => {
    const x = u * scale;
    const y = v * scale * 0.5;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const hash = (ix: number, iy: number): number => {
      const wrappedX = ((ix % scale) + scale) % scale;
      const value = Math.sin(wrappedX * 127.1 + iy * 311.7) * 43758.5453;
      return value - Math.floor(value);
    };
    const top = THREE.MathUtils.lerp(hash(x0, y0), hash(x0 + 1, y0), sx);
    const bottom = THREE.MathUtils.lerp(hash(x0, y0 + 1), hash(x0 + 1, y0 + 1), sx);
    return THREE.MathUtils.lerp(top, bottom, sy);
  };

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const v = y / height;
      const granulation =
        smoothNoise(u, v, 480) * 0.52 +
        smoothNoise(u, v, 192) * 0.33 +
        smoothNoise(u, v, 60) * 0.15;
      const brightness = 0.82 + granulation * 0.28;
      const index = (y * width + x) * 4;
      image.data[index] = Math.min(255, 255 * brightness);
      image.data[index + 1] = Math.min(255, (112 + granulation * 91) * brightness);
      image.data[index + 2] = Math.min(255, (24 + granulation * 38) * brightness);
      image.data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas for solar glow');
  const gradient = context.createRadialGradient(128, 128, 8, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255, 247, 214, 0.9)');
  gradient.addColorStop(0.18, 'rgba(255, 154, 52, 0.42)');
  gradient.addColorStop(0.48, 'rgba(255, 91, 24, 0.12)');
  gradient.addColorStop(1, 'rgba(255, 70, 18, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function atmosphereMaterial(color: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) } },
    vertexShader: ATMOSPHERE_VERTEX_SHADER,
    fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

export class StarterModel implements SceneModel {
  readonly root = new THREE.Group();

  private readonly sun: THREE.Mesh;
  private readonly corona: THREE.Sprite;
  private readonly planets: AnimatedPlanet[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly wireframeMaterials: THREE.MeshStandardMaterial[] = [];

  constructor() {
    this.root.name = 'SolarSystem';
    this.root.add(new THREE.HemisphereLight('#a9c5ff', '#17101d', 0.42));

    const sunGeometry = new THREE.SphereGeometry(0.88, 128, 96);
    const sunMap = makeSunTexture();
    const sunMaterial = new THREE.MeshStandardMaterial({
      map: sunMap,
      emissive: new THREE.Color('#ff7016'),
      emissiveMap: sunMap,
      emissiveIntensity: 0.85,
      roughness: 1,
    });
    this.sun = new THREE.Mesh(sunGeometry, sunMaterial);
    this.sun.name = 'Sun';
    this.root.add(this.sun);
    this.geometries.push(sunGeometry);
    this.textures.push(sunMap);
    this.materials.push(sunMaterial);
    this.wireframeMaterials.push(sunMaterial);

    const glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture(),
      color: '#ff9e4a',
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.corona = new THREE.Sprite(glowMaterial);
    this.corona.scale.set(5.5, 5.5, 1);
    this.root.add(this.corona);
    this.materials.push(glowMaterial);
    this.textures.push(glowMaterial.map!);

    const sunlight = new THREE.PointLight('#fff0d6', 155, 90, 2);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(1024, 1024);
    sunlight.shadow.bias = -0.00015;
    this.root.add(sunlight);

    this.addStars();
    this.addOrbitPaths();

    PLANETS.forEach((spec, index) => {
      const orbit = new THREE.Group();
      orbit.name = `Orbit-${index}`;
      this.root.add(orbit);

      const geometry = new THREE.SphereGeometry(spec.size, 96, 64);
      const texture = loadTexture(spec.texture);
      const normalMap = spec.normalTexture ? loadTexture(spec.normalTexture, false) : undefined;
      const material = new THREE.MeshStandardMaterial({
        map: texture,
        ...(normalMap ? { normalMap } : {}),
        normalScale: new THREE.Vector2(0.3, 0.3),
        color: '#ffffff',
        roughness: spec.surface === 'earth' ? 0.78 : 0.9,
        metalness: 0,
      });
      const body = new THREE.Mesh(geometry, material);
      body.position.x = spec.radius;
      body.rotation.z = spec.tilt;
      body.castShadow = true;
      body.receiveShadow = true;
      orbit.add(body);
      this.geometries.push(geometry);
      this.textures.push(texture);
      if (normalMap) this.textures.push(normalMap);
      this.materials.push(material);
      this.wireframeMaterials.push(material);

      let clouds: THREE.Mesh | undefined;
      if (spec.surface === 'earth') {
        const cloudMap = loadTexture('2k_earth_clouds.jpg', false);
        const cloudMaterial = new THREE.MeshStandardMaterial({
          color: '#ffffff',
          alphaMap: cloudMap,
          transparent: true,
          opacity: 0.9,
          roughness: 1,
          depthWrite: false,
        });
        clouds = new THREE.Mesh(
          new THREE.SphereGeometry(spec.size * 1.012, 64, 48),
          cloudMaterial,
        );
        clouds.position.copy(body.position);
        clouds.rotation.z = spec.tilt;
        orbit.add(clouds);
        this.geometries.push(clouds.geometry);
        this.textures.push(cloudMap);
        this.materials.push(cloudMaterial);
      } else if (spec.surface === 'rocky' && spec.atmosphere) {
        const cloudMap = loadTexture('2k_venus_atmosphere.jpg');
        const cloudMaterial = new THREE.MeshStandardMaterial({
          map: cloudMap,
          color: '#ffffff',
          transparent: true,
          opacity: 0.34,
          roughness: 1,
          depthWrite: false,
        });
        clouds = new THREE.Mesh(
          new THREE.SphereGeometry(spec.size * 1.018, 64, 48),
          cloudMaterial,
        );
        clouds.position.copy(body.position);
        clouds.rotation.z = spec.tilt;
        orbit.add(clouds);
        this.geometries.push(clouds.geometry);
        this.textures.push(cloudMap);
        this.materials.push(cloudMaterial);
      }

      let atmosphere: THREE.Mesh | undefined;
      if (spec.atmosphere) {
        const atmosphereGeometry = new THREE.SphereGeometry(spec.size * 1.095, 64, 48);
        const atmosphereColor = spec.surface === 'earth' ? '#58aaff' : '#f6c477';
        atmosphere = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial(atmosphereColor));
        atmosphere.position.copy(body.position);
        atmosphere.rotation.z = spec.tilt;
        orbit.add(atmosphere);
        this.geometries.push(atmosphereGeometry);
        this.materials.push(atmosphere.material as THREE.Material);
      }

      if (spec.rings) {
        const ringGeometry = new THREE.RingGeometry(spec.size * 1.28, spec.size * 2.32, 256, 8);
        const ringUv = ringGeometry.getAttribute('uv');
        const positions = ringGeometry.getAttribute('position');
        for (let i = 0; i < ringUv.count; i += 1) {
          const x = positions.getX(i);
          const y = positions.getY(i);
          const radius = Math.sqrt(x * x + y * y);
          ringUv.setXY(i, (radius - spec.size * 1.28) / (spec.size * 1.04), 0.5);
        }
        ringUv.needsUpdate = true;
        const ringMap = loadTexture('2k_saturn_ring_alpha.png', false);
        ringMap.wrapS = THREE.ClampToEdgeWrapping;
        ringMap.wrapT = THREE.ClampToEdgeWrapping;
        const ringMaterial = new THREE.MeshStandardMaterial({
          color: '#d8c49c',
          alphaMap: ringMap,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
          roughness: 0.88,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeometry, ringMaterial);
        ring.position.copy(body.position);
        ring.rotation.x = -Math.PI / 2;
        ring.rotation.z = spec.tilt;
        ring.castShadow = true;
        orbit.add(ring);
        this.geometries.push(ringGeometry);
        this.textures.push(ringMap);
        this.materials.push(ringMaterial);
      }

      this.planets.push({
        orbit,
        body,
        clouds,
        atmosphere,
        spinSpeed: spec.spinSpeed,
        orbitSpeed: spec.orbitSpeed,
        phase: index * 0.92,
      });
    });
  }

  update(delta: number, elapsed: number): void {
    this.sun.rotation.y = elapsed * 0.08;
    this.corona.material.rotation = elapsed * 0.018;

    for (const planet of this.planets) {
      planet.orbit.rotation.y = planet.phase + elapsed * planet.orbitSpeed * 0.12;
      planet.body.rotation.y += delta * planet.spinSpeed;
      if (planet.clouds) planet.clouds.rotation.y += delta * planet.spinSpeed * 1.12;
      if (planet.atmosphere) planet.atmosphere.rotation.y += delta * planet.spinSpeed * 0.4;
    }
  }

  setWireframe(enabled: boolean): void {
    for (const material of this.wireframeMaterials) material.wireframe = enabled;
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.root.clear();
  }

  private addOrbitPaths(): void {
    for (const spec of PLANETS) {
      const points: THREE.Vector3[] = [];
      for (let i = 0; i <= 256; i += 1) {
        const angle = (i / 256) * Math.PI * 2;
        points.push(
          new THREE.Vector3(Math.cos(angle) * spec.radius, 0, Math.sin(angle) * spec.radius),
        );
      }
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const material = new THREE.LineBasicMaterial({
        color: '#8195b8',
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
      });
      this.root.add(new THREE.LineLoop(geometry, material));
      this.geometries.push(geometry);
      this.materials.push(material);
    }
  }

  private addStars(): void {
    let seed = 19371;
    const random = (): number => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const positions = new Float32Array(4200 * 3);
    const colors = new Float32Array(4200 * 3);
    for (let i = 0; i < 4200; i += 1) {
      const theta = random() * Math.PI * 2;
      const vertical = random() * 2 - 1;
      const distance = 48 + random() * 34;
      const horizontal = Math.sqrt(1 - vertical * vertical);
      positions[i * 3] = Math.cos(theta) * horizontal * distance;
      positions[i * 3 + 1] = vertical * distance;
      positions[i * 3 + 2] = Math.sin(theta) * horizontal * distance;

      const tint = random();
      colors[i * 3] = 0.68 + tint * 0.32;
      colors[i * 3 + 1] = 0.75 + tint * 0.24;
      colors[i * 3 + 2] = 0.88 + tint * 0.12;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      sizeAttenuation: true,
      depthWrite: false,
    });
    this.root.add(new THREE.Points(geometry, material));
    this.geometries.push(geometry);
    this.materials.push(material);
  }
}
