export const SCENE_CONFIG = {
  background: '#02030a',
  fogColor: '#02030a',
  fogNear: 30,
  fogFar: 90,
  showGrid: false,
  showFloor: false,
  autoRotate: true,
  autoRotateSpeed: 0.18,
  paused: false,
  wireframe: false,
} as const;

export const CAMERA_CONFIG = {
  fov: 40,
  near: 0.1,
  far: 180,
  initialPosition: [8, 12, 17] as const,
  initialTarget: [0, 0, 0] as const,
  minDistance: 1.8,
  maxDistance: 35,
  maxPolarAngle: Math.PI * 0.495,
  dampingFactor: 0.06,
} as const;

export const RENDERER_CONFIG = {
  maxPixelRatio: 2,
  toneMappingExposure: 1.15,
  shadowMapSize: 2048,
} as const;

export const LIGHTING_CONFIG = {
  environmentIntensity: 0,
  keyLightColor: '#fff6ea',
  keyLightIntensity: 0.08,
  keyLightPosition: [5, 8, 5] as const,
  fillLightColor: '#a7c8ff',
  fillLightIntensity: 0.025,
  fillLightPosition: [-5, 4, 2] as const,
  rimLightColor: '#ffd2a6',
  rimLightIntensity: 0.04,
  rimLightPosition: [-2, 5, -6] as const,
} as const;
