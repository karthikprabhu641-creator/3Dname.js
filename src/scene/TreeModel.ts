import * as THREE from 'three';
import type { SceneModel } from './Model';

interface WindUniforms {
  time: { value: number };
  strength: { value: number };
}

interface SwayJoint {
  group: THREE.Group;
  restAngle: number;
  sensitivity: number;
  stiffness: number;
  damping: number;
  angle: number;
  velocity: number;
  phase: number;
}

interface CrownLobe {
  x: number;
  y: number;
  z: number;
  radius: number;
  count: number;
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function makeBarkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas for bark texture');

  const base = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  base.addColorStop(0, '#553722');
  base.addColorStop(0.45, '#856042');
  base.addColorStop(1, '#422a1d');
  context.fillStyle = base;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const random = seededRandom(3107);
  for (let i = 0; i < 390; i += 1) {
    const x = random() * canvas.width;
    const width = 0.5 + random() * 4.5;
    const shift = (random() - 0.5) * 26;
    context.beginPath();
    context.moveTo(x, 0);
    context.bezierCurveTo(
      x + shift,
      canvas.height * 0.28,
      x - shift * 0.6,
      canvas.height * 0.72,
      x + shift * 0.4,
      canvas.height,
    );
    context.strokeStyle =
      random() > 0.46 ? 'rgba(36, 22, 14, 0.3)' : 'rgba(208, 166, 112, 0.18)';
    context.lineWidth = width;
    context.stroke();
  }

  for (let i = 0; i < 1100; i += 1) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const length = 2 + random() * 20;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (random() - 0.5) * 4, y + length);
    context.strokeStyle = `rgba(26, 17, 12, ${0.08 + random() * 0.2})`;
    context.lineWidth = 0.5 + random() * 1.3;
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.7, 1.4);
  texture.anisotropy = 8;
  return texture;
}

function makeGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas for ground texture');

  const image = context.createImageData(canvas.width, canvas.height);
  const noise = (u: number, v: number, scale: number): number => {
    const x = u * scale;
    const y = v * scale;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const smoothX = (x - x0) ** 2 * (3 - 2 * (x - x0));
    const smoothY = (y - y0) ** 2 * (3 - 2 * (y - y0));
    const hash = (ix: number, iy: number): number => {
      const wrappedX = ((ix % scale) + scale) % scale;
      const wrappedY = ((iy % scale) + scale) % scale;
      const value = Math.sin(wrappedX * 127.1 + wrappedY * 311.7) * 43758.5453;
      return value - Math.floor(value);
    };
    const top = THREE.MathUtils.lerp(hash(x0, y0), hash(x0 + 1, y0), smoothX);
    const bottom = THREE.MathUtils.lerp(hash(x0, y0 + 1), hash(x0 + 1, y0 + 1), smoothX);
    return THREE.MathUtils.lerp(top, bottom, smoothY);
  };

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const u = x / canvas.width;
      const v = y / canvas.height;
      const variation =
        noise(u, v, 7) * 0.48 +
        noise(u, v, 21) * 0.3 +
        noise(u, v, 63) * 0.16 +
        noise(u, v, 147) * 0.06;
      const index = (y * canvas.width + x) * 4;
      image.data[index] = 45 + variation * 33;
      image.data[index + 1] = 50 + variation * 38;
      image.data[index + 2] = 34 + variation * 23;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(100, 100);
  texture.anisotropy = 8;
  return texture;
}

function makeSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas for sky texture');

  const sky = context.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#17283d');
  sky.addColorStop(0.35, '#395a70');
  sky.addColorStop(0.58, '#a9c5c6');
  sky.addColorStop(0.67, '#d6cba8');
  sky.addColorStop(1, '#74724f');
  context.fillStyle = sky;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const haze = context.createRadialGradient(256, 170, 2, 256, 170, 180);
  haze.addColorStop(0, 'rgba(255, 242, 207, 0.3)');
  haze.addColorStop(1, 'rgba(255, 242, 207, 0)');
  context.fillStyle = haze;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.07, 0.03, 0.06, 0.085);
  shape.quadraticCurveTo(0.04, 0.135, 0, 0.17);
  shape.quadraticCurveTo(-0.04, 0.135, -0.06, 0.085);
  shape.quadraticCurveTo(-0.07, 0.03, 0, 0);
  const geometry = new THREE.ShapeGeometry(shape, 8);
  const position = geometry.getAttribute('position');
  geometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(new Float32Array(position.count * 3).fill(1), 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

function makeLeafTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas for leaf texture');

  const fill = context.createLinearGradient(0, 0, 128, 256);
  fill.addColorStop(0, '#9abc60');
  fill.addColorStop(0.48, '#548742');
  fill.addColorStop(1, '#285b38');
  context.beginPath();
  context.moveTo(64, 250);
  context.quadraticCurveTo(118, 195, 66, 6);
  context.quadraticCurveTo(8, 192, 64, 250);
  context.fillStyle = fill;
  context.fill();

  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(64, 246);
  context.quadraticCurveTo(65, 135, 66, 11);
  context.strokeStyle = 'rgba(205, 224, 142, 0.62)';
  context.lineWidth = 2.2;
  context.stroke();
  for (let i = 0; i < 7; i += 1) {
    const y = 52 + i * 25;
    const side = i % 2 === 0 ? -1 : 1;
    context.beginPath();
    context.moveTo(65, y + 10);
    context.quadraticCurveTo(65 + side * 18, y - 2, 65 + side * 31, y - 11);
    context.strokeStyle = 'rgba(206, 225, 148, 0.32)';
    context.lineWidth = 1;
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeGrassBladeGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      new Float32Array([
        -0.035, 0, 0, 0.035, 0, 0, 0, 0.48, 0,
        0, 0, -0.035, 0, 0, 0.035, 0, 0.48, 0,
      ]),
      3,
    ),
  );
  geometry.setIndex([0, 1, 2, 3, 4, 5]);
  const position = geometry.getAttribute('position');
  geometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(new Float32Array(position.count * 3).fill(1), 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

function makeWindMaterial(
  uniforms: WindUniforms,
  height: number,
  bendAmount: number,
  materialColor: string,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: materialColor,
    roughness: 0.82,
    side: THREE.DoubleSide,
    vertexColors: true,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uniforms.time;
    shader.uniforms.uWindStrength = uniforms.strength;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
       uniform float uWindTime;
       uniform float uWindStrength;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       float bladeHeight = clamp(position.y / ${height.toFixed(2)}, 0.0, 1.0);
       float phase = instanceMatrix[3].x * 0.72 + instanceMatrix[3].z * 0.91;
       float gust = sin(uWindTime * 1.7 - phase) + 0.35 * sin(uWindTime * 2.6 + phase * 1.8);
       float sway = gust * uWindStrength * ${bendAmount.toFixed(3)} * pow(bladeHeight, 1.7);
       vec3 windOffset = vec3(sway, 0.0, sway * 0.34);
       mvPosition.xyz += (modelViewMatrix * vec4(windOffset, 0.0)).xyz;
       gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  material.customProgramCacheKey = () => `wind-${height}-${bendAmount}`;
  return material;
}

function makeLimb(
  length: number,
  baseRadius: number,
  tipRadius: number,
  material: THREE.Material,
  geometries: THREE.BufferGeometry[],
): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(tipRadius, baseRadius, length, 10, 4);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.z = -Math.PI / 2;
  mesh.position.x = length * 0.5;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  geometries.push(geometry);
  return mesh;
}

export class TreeModel implements SceneModel {
  readonly root = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly swayJoints: SwayJoint[] = [];
  private readonly windUniforms: WindUniforms = {
    time: { value: 0 },
    strength: { value: 0.55 },
  };

  private readonly trunkAssembly = new THREE.Group();
  private readonly airPositions: Float32Array;
  private readonly airVelocities: Float32Array;
  private readonly airPoints: THREE.Points;
  private trunkAngle = 0;
  private trunkVelocity = 0;

  constructor() {
    this.root.name = 'WindTree';
    this.root.add(new THREE.HemisphereLight('#d5e5ff', '#33432d', 1.8));

    const sunlight = new THREE.DirectionalLight('#ffe5c4', 3);
    sunlight.position.set(-5, 9, 6);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(2048, 2048);
    sunlight.shadow.camera.near = 0.5;
    sunlight.shadow.camera.far = 32;
    sunlight.shadow.camera.left = -10;
    sunlight.shadow.camera.right = 10;
    sunlight.shadow.camera.top = 10;
    sunlight.shadow.camera.bottom = -10;
    sunlight.shadow.bias = -0.00035;
    sunlight.shadow.normalBias = 0.03;
    this.root.add(sunlight);

    const skyBounce = new THREE.DirectionalLight('#b7d1ff', 0.9);
    skyBounce.position.set(4, 6, 8);
    this.root.add(skyBounce);

    const skyTexture = makeSkyTexture();
    const skyGeometry = new THREE.SphereGeometry(90, 64, 32);
    const skyMaterial = new THREE.MeshBasicMaterial({
      map: skyTexture,
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
    });
    const sky = new THREE.Mesh(skyGeometry, skyMaterial);
    sky.renderOrder = -1;
    this.root.add(sky);
    this.geometries.push(skyGeometry);
    this.materials.push(skyMaterial);
    this.textures.push(skyTexture);

    const groundMap = makeGroundTexture();
    const groundBump = groundMap.clone();
    groundBump.colorSpace = THREE.NoColorSpace;
    groundBump.needsUpdate = true;
    this.textures.push(groundMap, groundBump);

    const groundGeometry = new THREE.CircleGeometry(80, 160);
    const groundMaterial = new THREE.MeshStandardMaterial({
      map: groundMap,
      bumpMap: groundBump,
      bumpScale: 0.045,
      roughness: 0.96,
      color: '#b7b79a',
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.08;
    ground.receiveShadow = true;
    this.root.add(ground);
    this.geometries.push(groundGeometry);
    this.materials.push(groundMaterial);

    const barkMap = makeBarkTexture();
    const barkBump = barkMap.clone();
    barkBump.colorSpace = THREE.NoColorSpace;
    barkBump.needsUpdate = true;
    this.textures.push(barkMap, barkBump);
    const barkMaterial = new THREE.MeshStandardMaterial({
      map: barkMap,
      bumpMap: barkBump,
      bumpScale: 0.065,
      roughness: 0.92,
      color: '#b4a08b',
    });
    this.materials.push(barkMaterial);

    this.root.add(this.trunkAssembly);
    this.addTrunk(barkMaterial);
    this.addBranches(barkMaterial);
    this.addFoliage();
    this.addGrass();

    const random = seededRandom(56021);
    const particleCount = 340;
    this.airPositions = new Float32Array(particleCount * 3);
    this.airVelocities = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      this.airPositions[i * 3] = (random() - 0.5) * 18;
      this.airPositions[i * 3 + 1] = 0.3 + random() * 5.4;
      this.airPositions[i * 3 + 2] = (random() - 0.5) * 18;
      this.airVelocities[i * 3] = 0.18 + random() * 0.36;
      this.airVelocities[i * 3 + 1] = (random() - 0.5) * 0.035;
      this.airVelocities[i * 3 + 2] = (random() - 0.5) * 0.12;
    }

    const airGeometry = new THREE.BufferGeometry();
    airGeometry.setAttribute('position', new THREE.BufferAttribute(this.airPositions, 3));
    const airMaterial = new THREE.PointsMaterial({
      color: '#c6d6a5',
      size: 0.026,
      transparent: true,
      opacity: 0.3,
      sizeAttenuation: true,
      depthWrite: false,
    });
    this.airPoints = new THREE.Points(airGeometry, airMaterial);
    this.root.add(this.airPoints);
    this.geometries.push(airGeometry);
    this.materials.push(airMaterial);
  }

  update(delta: number, elapsed: number): void {
    const gust = Math.max(0, Math.sin(elapsed * 0.34 + 0.8)) ** 5;
    const breeze = 0.34 + 0.12 * Math.sin(elapsed * 0.7) + gust * 0.38;
    const windWave = Math.sin(elapsed * 0.63) * 0.72 + Math.sin(elapsed * 1.17 + 1.2) * 0.28;
    const windTarget = windWave * breeze;
    this.windUniforms.time.value = elapsed;
    this.windUniforms.strength.value = breeze;

    const trunkAcceleration = (windTarget * 0.038 - this.trunkAngle) * 5.5 - this.trunkVelocity * 2.8;
    this.trunkVelocity += trunkAcceleration * delta;
    this.trunkAngle += this.trunkVelocity * delta;
    this.trunkAssembly.rotation.z = this.trunkAngle;
    this.trunkAssembly.rotation.x = Math.sin(elapsed * 0.38) * 0.012;

    for (const joint of this.swayJoints) {
      const target = windTarget * joint.sensitivity;
      const acceleration =
        (target - joint.angle) * joint.stiffness - joint.velocity * joint.damping;
      joint.velocity += acceleration * delta;
      joint.angle += joint.velocity * delta;
      joint.group.rotation.z = joint.restAngle + joint.angle;
    }

    for (let i = 0; i < this.airPositions.length / 3; i += 1) {
      const index = i * 3;
      this.airPositions[index]! +=
        delta * (this.airVelocities[index]! + breeze * (0.4 + windWave * 0.15));
      this.airPositions[index + 1]! +=
        delta * (this.airVelocities[index + 1]! + Math.sin(elapsed + i) * 0.012);
      this.airPositions[index + 2]! +=
        delta * (this.airVelocities[index + 2]! + Math.sin(elapsed * 0.6 + i * 0.1) * 0.04);

      if (this.airPositions[index]! > 9) this.airPositions[index] = -9;
      if (this.airPositions[index + 1]! > 6) this.airPositions[index + 1] = 0.25;
      if (this.airPositions[index + 2]! > 9) this.airPositions[index + 2] = -9;
      if (this.airPositions[index + 2]! < -9) this.airPositions[index + 2] = 9;
    }
    this.airPoints.geometry.getAttribute('position').needsUpdate = true;
  }

  setWireframe(enabled: boolean): void {
    for (const material of this.materials) {
      if (material instanceof THREE.MeshStandardMaterial) material.wireframe = enabled;
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.root.clear();
  }

  private addTrunk(material: THREE.Material): void {
    const geometry = new THREE.CylinderGeometry(0.065, 0.34, 5.1, 24, 36);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i) + 2.55;
      position.setY(i, y);
      position.setX(i, position.getX(i) + Math.sin(y * 0.73) * 0.075);
      position.setZ(i, position.getZ(i) + Math.sin(y * 0.48) * 0.045);
    }
    geometry.computeVertexNormals();
    const trunk = new THREE.Mesh(geometry, material);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    this.trunkAssembly.add(trunk);
    this.geometries.push(geometry);

    const random = seededRandom(4103);
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2 + random() * 0.2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.16, 0),
        new THREE.Vector3(Math.cos(angle) * 0.38, 0.03, Math.sin(angle) * 0.38),
        new THREE.Vector3(Math.cos(angle) * (0.72 + random() * 0.24), -0.04, Math.sin(angle) * (0.72 + random() * 0.24)),
      ]);
      const rootGeometry = new THREE.TubeGeometry(curve, 14, 0.075, 7, false);
      const root = new THREE.Mesh(rootGeometry, material);
      root.castShadow = true;
      root.receiveShadow = true;
      this.trunkAssembly.add(root);
      this.geometries.push(rootGeometry);
    }
  }

  private addBranches(material: THREE.Material): void {
    const branches = [
      { y: 1.45, angle: 0.4, length: 1.55, tilt: 0.32 },
      { y: 1.85, angle: 2.2, length: 1.62, tilt: 0.3 },
      { y: 2.25, angle: 4.1, length: 1.48, tilt: 0.34 },
      { y: 2.58, angle: 5.7, length: 1.4, tilt: 0.3 },
      { y: 2.92, angle: 1.3, length: 1.3, tilt: 0.28 },
      { y: 3.28, angle: 3.25, length: 1.18, tilt: 0.27 },
      { y: 3.58, angle: 0.1, length: 1.0, tilt: 0.25 },
      { y: 3.82, angle: 4.7, length: 0.82, tilt: 0.23 },
    ];

    branches.forEach((spec, index) => {
      const group = new THREE.Group();
      group.position.set(Math.sin(spec.y * 0.73) * 0.075, spec.y, Math.sin(spec.y * 0.48) * 0.045);
      group.rotation.y = spec.angle;
      group.rotation.z = spec.tilt;
      this.trunkAssembly.add(group);

      group.add(
        makeLimb(spec.length, 0.11 - index * 0.008, 0.018, material, this.geometries),
      );

      for (let twig = 0; twig < 3; twig += 1) {
        const fork = new THREE.Group();
        fork.position.x = spec.length * (0.35 + twig * 0.19);
        fork.rotation.z = twig === 1 ? -0.25 : 0.42;
        group.add(fork);
        const twigLength = spec.length * (0.3 - twig * 0.025);
        fork.add(
          makeLimb(twigLength, 0.037 - twig * 0.004, 0.006, material, this.geometries),
        );
      }

      this.swayJoints.push({
        group,
        restAngle: spec.tilt,
        sensitivity: 0.11 + index * 0.012,
        stiffness: 13 - index * 0.45,
        damping: 4.6,
        angle: 0,
        velocity: 0,
        phase: index * 0.7,
      });
    });
  }

  private addFoliage(): void {
    const geometry = makeLeafGeometry();
    const leafMap = makeLeafTexture();
    this.textures.push(leafMap);
    const material = makeWindMaterial(this.windUniforms, 0.17, 0.035, '#ffffff');
    material.map = leafMap;
    material.emissive.set('#769747');
    material.emissiveIntensity = 0.25;
    const lobes: CrownLobe[] = [
      { x: 0, y: 4.44, z: 0, radius: 0.78, count: 1000 },
      { x: 0.56, y: 3.97, z: 0.13, radius: 0.83, count: 1030 },
      { x: -0.57, y: 3.89, z: 0.18, radius: 0.82, count: 1030 },
      { x: 0.12, y: 3.89, z: -0.62, radius: 0.8, count: 970 },
      { x: 0.1, y: 3.76, z: 0.65, radius: 0.8, count: 970 },
      { x: 0.92, y: 3.42, z: -0.34, radius: 0.72, count: 945 },
      { x: -0.89, y: 3.37, z: -0.24, radius: 0.73, count: 945 },
      { x: 0.49, y: 3.34, z: 0.78, radius: 0.72, count: 920 },
      { x: -0.42, y: 3.32, z: 0.82, radius: 0.7, count: 890 },
      { x: 0.05, y: 3.42, z: -0.05, radius: 0.94, count: 1215 },
    ];
    const count = lobes.reduce((total, lobe) => total + lobe.count, 0);
    const leaves = new THREE.InstancedMesh(geometry, material, count);
    const random = seededRandom(90125);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let index = 0;

    for (const lobe of lobes) {
      for (let i = 0; i < lobe.count; i += 1) {
        let x = 0;
        let y = 0;
        let z = 0;
        do {
          x = random() * 2 - 1;
          y = random() * 2 - 1;
          z = random() * 2 - 1;
        } while (x * x + y * y + z * z > 1);

        dummy.position.set(
          lobe.x + x * lobe.radius,
          lobe.y + y * lobe.radius,
          lobe.z + z * lobe.radius,
        );
        dummy.rotation.set(random() * Math.PI, random() * Math.PI * 2, random() * Math.PI);
        dummy.scale.setScalar(0.38 + random() * 0.32);
        dummy.updateMatrix();
        leaves.setMatrixAt(index, dummy.matrix);
        color.setHSL(0.285 + random() * 0.055, 0.4 + random() * 0.22, 0.42 + random() * 0.2);
        leaves.setColorAt(index, color);
        index += 1;
      }
    }

    leaves.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    if (leaves.instanceColor) leaves.instanceColor.setUsage(THREE.StaticDrawUsage);
    leaves.castShadow = false;
    leaves.receiveShadow = true;
    this.trunkAssembly.add(leaves);
    this.geometries.push(geometry);
    this.materials.push(material);
  }

  private addGrass(): void {
    const geometry = makeGrassBladeGeometry();
    const material = makeWindMaterial(this.windUniforms, 0.48, 0.2, '#ffffff');
    const count = 42000;
    const grass = new THREE.InstancedMesh(geometry, material, count);
    const random = seededRandom(6013);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * 70;
      dummy.position.set(Math.cos(angle) * radius, -0.07, Math.sin(angle) * radius);
      dummy.rotation.set(0, random() * Math.PI * 2, 0);
      const height = 0.22 + random() * 0.25;
      dummy.scale.set(0.45 + random() * 0.45, height, 0.45 + random() * 0.45);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.24 + random() * 0.1, 0.3 + random() * 0.2, 0.22 + random() * 0.12);
      grass.setColorAt(i, color);
    }

    grass.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    if (grass.instanceColor) grass.instanceColor.setUsage(THREE.StaticDrawUsage);
    grass.castShadow = false;
    grass.receiveShadow = true;
    this.root.add(grass);
    this.geometries.push(geometry);
    this.materials.push(material);
  }
}
