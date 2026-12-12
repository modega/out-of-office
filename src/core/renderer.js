import * as THREE from 'three';

/**
 * Creates the WebGL2 renderer with the project's colour, shadow and pixel-ratio conventions.
 * @param {HTMLElement} container
 */
export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);
  return renderer;
}

/**
 * Shared materials. Most models use vertex colours with one flat-shaded standard material.
 */
export function createMaterials() {
  const flat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });
  return {
    /** Instanced world geometry. */
    flat,
    /**
     * Same look for the non-instanced character meshes. Sharing one material between instanced
     * and plain meshes makes three switch shader programs back and forth every frame.
     */
    character: flat.clone(),
    /** Shadow-pass material for the non-instanced character meshes (see `character`). */
    characterDepth: new THREE.MeshDepthMaterial(),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    coin: new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.35,
      metalness: 0.3,
      emissive: new THREE.Color(0x8a5a00),
      emissiveIntensity: 0.55,
    }),
    particle: new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x4a4a4a),
    }),
    halo: new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  };
}

/** @typedef {ReturnType<typeof createMaterials>} Materials */

/** @param {Materials} materials */
export function disposeMaterials(materials) {
  for (const m of Object.values(materials)) m.dispose();
}
