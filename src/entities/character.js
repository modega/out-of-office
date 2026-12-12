import * as THREE from 'three';

/**
 * Slot indices of a pose. Poses are Float32Arrays so per-frame blending stores plain floats
 * (string-keyed objects made V8 box every double and allocate each frame).
 */
export const P = Object.freeze({
  bodyY: 0,
  bodyX: 1,
  bodyZ: 2,
  torsoX: 3,
  torsoY: 4,
  torsoZ: 5,
  headX: 6,
  headY: 7,
  thighLX: 8,
  thighRX: 9,
  thighLZ: 10,
  thighRZ: 11,
  kneeLX: 12,
  kneeRX: 13,
  armLX: 14,
  armRX: 15,
  armLZ: 16,
  armRZ: 17,
  elbowLX: 18,
  elbowRX: 19,
});
const POSE_SIZE = 20;
/** Torso, head and arm slots, for upper-body-only overlays. */
const UPPER = [
  P.torsoX,
  P.torsoY,
  P.torsoZ,
  P.headX,
  P.headY,
  P.armLX,
  P.armRX,
  P.armLZ,
  P.armRZ,
  P.elbowLX,
  P.elbowRX,
];

/** @typedef {Float32Array} Pose */

/** @returns {Pose} */
export function createPose() {
  return new Float32Array(POSE_SIZE);
}

/**
 * out = a + (b - a) * w for every slot.
 * @param {Pose} out
 * @param {Pose} a
 * @param {Pose} b
 * @param {number} w
 */
export function blendPose(out, a, b, w) {
  for (let i = 0; i < POSE_SIZE; i++) out[i] = a[i] + (b[i] - a[i]) * w;
}

/**
 * Blends only the upper-body slots (torso, head, arms).
 * @param {Pose} out
 * @param {Pose} a
 * @param {Pose} b
 * @param {number} w
 */
export function blendUpperBody(out, a, b, w) {
  for (let n = 0; n < UPPER.length; n++) {
    const i = UPPER[n];
    out[i] = a[i] + (b[i] - a[i]) * w;
  }
}

/**
 * Frame-rate independent exponential smoothing factor.
 * @param {number} rate per second
 * @param {number} dt
 */
export function damp(rate, dt) {
  return 1 - Math.exp(-rate * dt);
}

/**
 * @typedef {object} RigSpec
 * @property {THREE.Material} material
 * @property {THREE.Material} depthMaterial custom shadow-pass material for these plain meshes
 * @property {number} hipY
 * @property {number} hipX
 * @property {number} thighLength
 * @property {number} waistY
 * @property {number} neckY
 * @property {number} shoulderX
 * @property {number} shoulderY
 * @property {number} upperArmLength
 * @property {THREE.BufferGeometry} pelvis
 * @property {THREE.BufferGeometry} thigh
 * @property {THREE.BufferGeometry} shin
 * @property {THREE.BufferGeometry} torso
 * @property {THREE.BufferGeometry} head
 * @property {THREE.BufferGeometry} upperArm
 * @property {THREE.BufferGeometry} forearm
 */

/**
 * Hierarchy of pivots for a two-legged, two-armed low-poly character facing -Z.
 */
export class CharacterRig {
  /** @param {RigSpec} spec */
  constructor(spec) {
    /** @type {RigSpec} */
    this.spec = spec;
    /** @type {THREE.Mesh[]} */
    this.meshes = [];
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);

    this.hips = new THREE.Group();
    this.hips.position.y = spec.hipY;
    this.body.add(this.hips);
    this.addMesh(this.hips, spec.pelvis);

    this.thighL = this.joint(this.hips, -spec.hipX, -0.02, spec.thigh);
    this.thighR = this.joint(this.hips, spec.hipX, -0.02, spec.thigh);
    this.kneeL = this.joint(this.thighL, 0, -spec.thighLength, spec.shin);
    this.kneeR = this.joint(this.thighR, 0, -spec.thighLength, spec.shin);

    this.torso = new THREE.Group();
    this.torso.position.y = spec.waistY;
    this.body.add(this.torso);
    this.addMesh(this.torso, spec.torso);

    this.neck = this.joint(this.torso, 0, spec.neckY, spec.head);
    this.shoulderL = this.joint(this.torso, -spec.shoulderX, spec.shoulderY, spec.upperArm);
    this.shoulderR = this.joint(this.torso, spec.shoulderX, spec.shoulderY, spec.upperArm);
    this.elbowL = this.joint(this.shoulderL, 0, -spec.upperArmLength, spec.forearm);
    this.elbowR = this.joint(this.shoulderR, 0, -spec.upperArmLength, spec.forearm);
  }

  /**
   * @param {THREE.Object3D} parent
   * @param {number} x
   * @param {number} y
   * @param {THREE.BufferGeometry} geometry
   */
  joint(parent, x, y, geometry) {
    const group = new THREE.Group();
    group.position.set(x, y, 0);
    parent.add(group);
    this.addMesh(group, geometry);
    return group;
  }

  /**
   * @param {THREE.Object3D} parent
   * @param {THREE.BufferGeometry} geometry
   * @param {THREE.Material} [material]
   * @returns {THREE.Mesh}
   */
  addMesh(parent, geometry, material) {
    const mesh = new THREE.Mesh(geometry, material ?? this.spec.material);
    mesh.castShadow = true;
    // A dedicated depth material keeps three from switching the shared shadow program between
    // instanced and non-instanced variants every frame.
    mesh.customDepthMaterial = this.spec.depthMaterial;
    parent.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  /** @param {Pose} p */
  applyPose(p) {
    this.body.position.y = p[P.bodyY];
    this.body.rotation.set(p[P.bodyX], 0, p[P.bodyZ]);
    this.torso.rotation.set(p[P.torsoX], p[P.torsoY], p[P.torsoZ]);
    this.neck.rotation.set(p[P.headX], p[P.headY], 0);
    this.thighL.rotation.set(p[P.thighLX], 0, p[P.thighLZ]);
    this.thighR.rotation.set(p[P.thighRX], 0, p[P.thighRZ]);
    this.kneeL.rotation.x = p[P.kneeLX];
    this.kneeR.rotation.x = p[P.kneeRX];
    this.shoulderL.rotation.set(p[P.armLX], 0, p[P.armLZ]);
    this.shoulderR.rotation.set(p[P.armRX], 0, p[P.armRZ]);
    this.elbowL.rotation.x = p[P.elbowLX];
    this.elbowR.rotation.x = p[P.elbowRX];
  }

  dispose() {
    /** @type {Set<THREE.BufferGeometry>} */
    const geometries = new Set();
    for (const mesh of this.meshes) geometries.add(mesh.geometry);
    for (const g of geometries) g.dispose();
    this.root.removeFromParent();
  }
}

/**
 * Writes the shared procedural run cycle into `out`.
 * @param {Pose} out
 * @param {number} phase radians
 * @param {number} amount 0..1 stride amplitude
 */
export function runPose(out, phase, amount) {
  const s = Math.sin(phase);
  const sOpp = Math.sin(phase + Math.PI);
  out[P.bodyY] = (Math.abs(Math.sin(phase)) * 0.08 - 0.03) * amount;
  out[P.bodyX] = 0;
  out[P.bodyZ] = 0;
  out[P.torsoX] = -0.2 * amount;
  out[P.torsoY] = s * 0.14 * amount;
  out[P.torsoZ] = 0;
  out[P.headX] = 0.12 * amount;
  out[P.headY] = -s * 0.08 * amount;
  out[P.thighLX] = s * 0.95 * amount;
  out[P.thighRX] = sOpp * 0.95 * amount;
  out[P.thighLZ] = 0;
  out[P.thighRZ] = 0;
  out[P.kneeLX] = -(0.25 + 1.05 * (0.5 - 0.5 * Math.sin(phase + 0.6))) * amount;
  out[P.kneeRX] = -(0.25 + 1.05 * (0.5 - 0.5 * Math.sin(phase + Math.PI + 0.6))) * amount;
  out[P.armLX] = -s * 0.9 * amount;
  out[P.armRX] = -sOpp * 0.9 * amount;
  out[P.armLZ] = -0.12;
  out[P.armRZ] = 0.12;
  out[P.elbowLX] = 1.2 + 0.25 * s * amount;
  out[P.elbowRX] = 1.2 + 0.25 * sOpp * amount;
}
