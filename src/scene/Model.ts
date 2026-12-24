import * as THREE from 'three';

export interface SceneModel {
  readonly root: THREE.Group;
  update(delta: number, elapsed: number): void;
  setWireframe(enabled: boolean): void;
  dispose(): void;
}

type Surface = 'rocky' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'ice' | 'sun';

interface PlanetSpec {
  surface: Surface;
  radius: number;
  size: number;
  color: string;
  orbitSpeed: number;
  spinSpeed: number;
  tilt: number;
  rings?: boolean;
}

interface AnimatedPlanet {
  orbit: THREE.Group;
  body: THREE.Mesh;
  clouds?: THREE.Mesh;
  ring?: THREE.Mesh;
  spinSpeed: number;
  orbitSpeed: number;
  phase: number;
}

const PLANETS: PlanetSpec[] = [
  { surface: 'rocky', radius: 1.65, size: 0.075, color: '#b8a58d', orbitSpeed: 0.72, spinSpeed: 0.55, tilt: 0.02 },
  { surface: 'rocky', radius: 2.35, size: 0.12, color: '#e5b878', orbitSpeed: 0.52, spinSpeed: 0.32, tilt: 0.04 },
  { surface: 'earth', radius: 3.15, size: 0.135, color: '#4b8fd0', orbitSpeed: 0.39, spinSpeed: 1.35, tilt: 0.41 },
  { surface: 'mars', radius: 4.05, size: 0.105, color: '#c76b4c', orbitSpeed: 0.31, spinSpeed: 1.05, tilt: 0.44 },
  { surface: 'jupiter', radius: 5.85, size: 0.52, color: '#d9b795', orbitSpeed: 0.17, spinSpeed: 1.9, tilt: 0.05 },
  { surface: 'saturn', radius: 8.0, size: 0.43, color: '#d7bd8b', orbitSpeed: 0.12, spinSpeed: 1.6, tilt: 0.47, rings: true },
  { surface: 'ice', radius: 10.1, size: 0.29, color: '#9bd8da', orbitSpeed: 0.085, spinSpeed: 1.25, tilt: 1.71 },
  { surface: 'ice', radius: 12.0, size: 0.28, color: '#527bd6', orbitSpeed: 0.065, spinSpeed: 1.1, tilt: 0.49 },
];

function colorChannels(color: string): [number, number, number] {
  const parsed = new THREE.Color(color);
  const toSrgb = (channel: number): number =>
    (channel <= 0.0031308
      ? channel * 12.92
      : 1.055 * channel ** (1 / 2.4) - 0.055) * 255;
  return [toSrgb(parsed.r), toSrgb(parsed.g), toSrgb(parsed.b)];
}

function surfaceTexture(surface: Surface, color: string): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas for planetary textures');

  const image = context.createImageData(width, height);
  const [baseR, baseG, baseB] = colorChannels(color);
  const fractal = (u: number, v: number): number =>
    Math.sin(u * 17 + Math.sin(v * 11) * 2.3) * 0.38 +
    Math.sin(v * 23 + Math.sin(u * 8) * 1.8) * 0.28 +
    Math.sin(u * 41 + v * 37) * 0.16 +
    Math.sin(u * 79 - v * 53) * 0.1;

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const noise = fractal(u, v);
      let r = baseR;
      let g = baseG;
      let b = baseB;
      let shade = noise * 0.2;

      if (surface === 'earth') {
        const latitude = Math.abs(v - 0.5) * 2;
        const land = noise + Math.sin(u * 9 + v * 6) * 0.16 > 0.17;
        if (latitude > 0.83) {
          r = 220; g = 231; b = 231;
        } else if (land) {
          const highland = Math.max(0, noise + 0.2);
          r = 54 + highland * 85;
          g = 91 + highland * 88;
          b = 42 + highland * 48;
        } else {
          r = 22 + noise * 24;
          g = 68 + noise * 44;
          b = 132 + noise * 66;
        }
        shade = 0;
      } else if (surface === 'jupiter' || surface === 'saturn' || surface === 'ice') {
        const band = Math.sin(v * (surface === 'jupiter' ? 155 : 110) + noise * 4);
        shade += band * (surface === 'jupiter' ? 0.14 : 0.11);
        if (surface === 'jupiter' && (u - 0.68) ** 2 + (v - 0.57) ** 2 < 0.003) {
          r *= 1.34; g *= 0.58; b *= 0.43;
        }
      } else if (surface === 'mars') {
        shade += noise * 0.12;
        if (noise > 0.48) { r *= 0.72; g *= 0.76; b *= 0.78; }
      } else if (surface === 'sun') {
        shade += Math.sin(v * 180 + noise * 8) * 0.1;
      } else {
        shade += noise * 0.15;
      }

      const index = (y * width + x) * 4;
      const multiplier = 1 + shade;
      image.data[index] = Math.max(0, Math.min(255, r * multiplier));
      image.data[index + 1] = Math.max(0, Math.min(255, g * multiplier));
      image.data[index + 2] = Math.max(0, Math.min(255, b * multiplier));
      image.data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function cloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas for cloud textures');
  const image = context.createImageData(canvas.width, canvas.height);

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const u = x / canvas.width;
      const v = y / canvas.height;
      const density =
        Math.sin(u * 28 + Math.sin(v * 15) * 2) +
        Math.sin(v * 38 + Math.sin(u * 18) * 2) +
        Math.sin(u * 57 + v * 43) * 0.45;
      const index = (y * canvas.width + x) * 4;
      image.data[index] = 255;
      image.data[index + 1] = 255;
      image.data[index + 2] = 255;
      image.data[index + 3] = density > 0.6 ? 150 : 0;
    }
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function ringTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas for Saturn’s rings');
  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y += 1) {
    const band = Math.sin(y * 0.16) * 0.18 + Math.sin(y * 0.039) * 0.16;
    const gaps = (y > 210 && y < 228) || (y > 330 && y < 343);
    const alpha = gaps ? 12 : Math.round(118 + band * 150);
    for (let x = 0; x < canvas.width; x += 1) {
      const index = (y * canvas.width + x) * 4;
      image.data[index] = 230;
      image.data[index + 1] = 210;
      image.data[index + 2] = 170;
      image.data[index + 3] = alpha;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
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
    const ambientFill = new THREE.HemisphereLight('#a9c5ff', '#17101d', 0.42);
    this.root.add(ambientFill);

    const sunGeometry = new THREE.SphereGeometry(0.88, 96, 72);
    const sunTexture = surfaceTexture('sun', '#ff9a32');
    const sunMaterial = new THREE.MeshStandardMaterial({
      map: sunTexture,
      emissive: new THREE.Color('#ff7016'),
      emissiveMap: sunTexture,
      emissiveIntensity: 1.8,
      roughness: 1,
    });
    this.sun = new THREE.Mesh(sunGeometry, sunMaterial);
    this.sun.name = 'Sun';
    this.sun.castShadow = false;
    this.root.add(this.sun);
    this.geometries.push(sunGeometry);
    this.textures.push(sunTexture);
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
    sunlight.position.set(0, 0, 0);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(1024, 1024);
    sunlight.shadow.bias = -0.00015;
    this.root.add(sunlight);

    this.addStars();
    this.addOrbitPaths();

    const earthClouds = cloudTexture();
    this.textures.push(earthClouds);

    PLANETS.forEach((spec, index) => {
      const orbit = new THREE.Group();
      orbit.name = `Orbit-${index}`;
      this.root.add(orbit);

      const geometry = new THREE.SphereGeometry(spec.size, 64, 48);
      const texture = surfaceTexture(spec.surface, spec.color);
      const material = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: spec.surface === 'earth' ? 0.72 : 0.9,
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
      this.materials.push(material);
      this.wireframeMaterials.push(material);

      let clouds: THREE.Mesh | undefined;
      if (spec.surface === 'earth') {
        const cloudMaterial = new THREE.MeshBasicMaterial({
          map: earthClouds,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        });
        clouds = new THREE.Mesh(
          new THREE.SphereGeometry(spec.size * 1.018, 48, 36),
          cloudMaterial,
        );
        clouds.position.copy(body.position);
        clouds.rotation.z = spec.tilt;
        orbit.add(clouds);
        this.geometries.push(clouds.geometry);
        this.materials.push(cloudMaterial);
      }

      let ring: THREE.Mesh | undefined;
      if (spec.rings) {
        const ringGeometry = new THREE.RingGeometry(spec.size * 1.28, spec.size * 2.32, 160, 8);
        const ringMap = ringTexture();
        const ringMaterial = new THREE.MeshStandardMaterial({
          map: ringMap,
          color: '#d8c49c',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.82,
          roughness: 0.85,
          depthWrite: false,
        });
        ring = new THREE.Mesh(ringGeometry, ringMaterial);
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
        ring,
        spinSpeed: spec.spinSpeed,
        orbitSpeed: spec.orbitSpeed,
        phase: index * 0.92,
      });
    });
  }

  update(delta: number, elapsed: number): void {
    this.sun.rotation.y = elapsed * 0.08;
    this.sun.rotation.x = Math.sin(elapsed * 0.04) * 0.025;
    this.corona.material.rotation = elapsed * 0.018;

    for (const planet of this.planets) {
      planet.orbit.rotation.y = planet.phase + elapsed * planet.orbitSpeed * 0.12;
      planet.body.rotation.y += delta * planet.spinSpeed;
      if (planet.clouds) planet.clouds.rotation.y += delta * planet.spinSpeed * 1.12;
      if (planet.ring) planet.ring.rotation.z = planet.body.rotation.y * 0.08;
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
        points.push(new THREE.Vector3(Math.cos(angle) * spec.radius, 0, Math.sin(angle) * spec.radius));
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
