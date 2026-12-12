import * as THREE from 'three';
import { box, cyl, mergeParts } from '../core/geometry.js';
import { CharacterRig, P, blendPose, createPose, damp, runPose } from './character.js';

const SKIN = 0xe8a982;
const DRESS = 0xff6f61;
const DRESS_DARK = 0xe0554a;
const FLOWER = 0xfff3a6;
const HAIR = 0x2e1a12;
const HAT = 0xf3d58a;
const HAT_BAND = 0xff4f8b;
const SANDAL = 0x8a5a33;
const DARK = 0x1d1d22;
const LIPS = 0xc81d4a;

/**
 * @typedef {object} WifeAnimState
 * @property {number} dt
 * @property {number} time
 * @property {number} distanceDelta
 * @property {number} speed
 * @property {'run' | 'grab'} mode
 * @property {number} ring 0..1 phone ringing intensity
 */

function pelvisGeometry() {
  /** @type {import('../core/geometry.js').Part[]} */
  const parts = [{ geometry: cyl(0.18, 0.34, 0.52, 10), color: DRESS, position: [0, -0.11, 0] }];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const y = -0.05 - (i % 3) * 0.12;
    const r = 0.18 + ((0.15 - y) / 0.52) * 0.16 + 0.005;
    parts.push({
      geometry: box(0.05, 0.05, 0.02),
      color: FLOWER,
      position: [Math.sin(a) * r, y, Math.cos(a) * r],
      rotation: [0, a, 0.6],
    });
  }
  return mergeParts(parts);
}

function thighGeometry() {
  return mergeParts([{ geometry: box(0.12, 0.42, 0.13), color: SKIN, position: [0, -0.21, 0] }]);
}

function shinGeometry() {
  return mergeParts([
    { geometry: box(0.1, 0.38, 0.11), color: SKIN, position: [0, -0.2, 0] },
    { geometry: box(0.115, 0.04, 0.23), color: SANDAL, position: [0, -0.4, -0.04] },
    { geometry: box(0.12, 0.03, 0.04), color: SANDAL, position: [0, -0.36, -0.08] },
  ]);
}

function torsoGeometry() {
  return mergeParts([
    { geometry: box(0.34, 0.4, 0.22), color: DRESS, position: [0, 0.2, 0] },
    { geometry: box(0.36, 0.06, 0.23), color: DRESS_DARK, position: [0, 0.03, 0] },
    { geometry: box(0.2, 0.09, 0.012), color: SKIN, position: [0, 0.37, -0.112] },
    { geometry: box(0.05, 0.08, 0.23), color: DRESS, position: [-0.12, 0.43, 0] },
    { geometry: box(0.05, 0.08, 0.23), color: DRESS, position: [0.12, 0.43, 0] },
    { geometry: box(0.07, 0.07, 0.02), color: FLOWER, position: [0.09, 0.26, -0.115] },
    { geometry: box(0.03, 0.03, 0.022), color: 0xffa62b, position: [0.09, 0.26, -0.116] },
  ]);
}

function headGeometry() {
  return mergeParts([
    { geometry: cyl(0.055, 0.06, 0.1, 6), color: SKIN, position: [0, 0.04, 0] },
    { geometry: box(0.23, 0.25, 0.23), color: SKIN, position: [0, 0.18, 0] },
    { geometry: box(0.245, 0.08, 0.245), color: HAIR, position: [0, 0.3, 0.01] },
    { geometry: box(0.25, 0.36, 0.07), color: HAIR, position: [0, 0.12, 0.115] },
    { geometry: box(0.03, 0.2, 0.16), color: HAIR, position: [-0.125, 0.2, 0.03] },
    { geometry: box(0.03, 0.2, 0.16), color: HAIR, position: [0.125, 0.2, 0.03] },
    { geometry: box(0.04, 0.04, 0.012), color: DARK, position: [-0.05, 0.2, -0.117] },
    { geometry: box(0.04, 0.04, 0.012), color: DARK, position: [0.05, 0.2, -0.117] },
    {
      geometry: box(0.065, 0.018, 0.01),
      color: HAIR,
      position: [-0.05, 0.245, -0.118],
      rotation: [0, 0, -0.45],
    },
    {
      geometry: box(0.065, 0.018, 0.01),
      color: HAIR,
      position: [0.05, 0.245, -0.118],
      rotation: [0, 0, 0.45],
    },
    { geometry: box(0.08, 0.055, 0.012), color: LIPS, position: [0, 0.105, -0.117] },
    { geometry: box(0.05, 0.03, 0.014), color: 0x4a0f1e, position: [0, 0.105, -0.119] },
    { geometry: cyl(0.37, 0.37, 0.025, 14), color: HAT, position: [0, 0.33, 0] },
    { geometry: cyl(0.15, 0.165, 0.13, 10), color: HAT, position: [0, 0.4, 0] },
    { geometry: cyl(0.168, 0.168, 0.04, 10), color: HAT_BAND, position: [0, 0.36, 0] },
  ]);
}

function upperArmGeometry() {
  return mergeParts([{ geometry: box(0.1, 0.27, 0.11), color: SKIN, position: [0, -0.12, 0] }]);
}

function forearmGeometry() {
  return mergeParts([
    { geometry: box(0.09, 0.22, 0.095), color: SKIN, position: [0, -0.11, 0] },
    { geometry: box(0.1, 0.03, 0.105), color: 0xf2c14e, position: [0, -0.21, 0] },
    { geometry: box(0.09, 0.09, 0.07), color: SKIN, position: [0, -0.27, 0] },
  ]);
}

export class Wife {
  /**
   * @param {THREE.Material} material flat vertex-coloured character material
   * @param {THREE.Material} depthMaterial shadow-pass material for character meshes
   */
  constructor(material, depthMaterial) {
    this.rig = new CharacterRig({
      material,
      depthMaterial,
      hipY: 0.9,
      hipX: 0.09,
      thighLength: 0.42,
      waistY: 0.98,
      neckY: 0.45,
      shoulderX: 0.22,
      shoulderY: 0.4,
      upperArmLength: 0.25,
      pelvis: pelvisGeometry(),
      thigh: thighGeometry(),
      shin: shinGeometry(),
      torso: torsoGeometry(),
      head: headGeometry(),
      upperArm: upperArmGeometry(),
      forearm: forearmGeometry(),
    });
    this.root = this.rig.root;

    this.phoneMaterial = new THREE.MeshStandardMaterial({
      color: 0x1b1f2a,
      emissive: new THREE.Color(0x5fd0ff),
      emissiveIntensity: 0.4,
      roughness: 0.4,
      flatShading: true,
    });
    this.phone = new THREE.Mesh(box(0.08, 0.15, 0.02), this.phoneMaterial);
    this.phone.position.set(0, -0.33, -0.03);
    this.phone.castShadow = true;
    this.phone.customDepthMaterial = depthMaterial;
    this.rig.elbowR.add(this.phone);

    this.pose = createPose();
    this.runP = createPose();
    this.grabP = createPose();
    this.phase = 0;
    this.wGrab = 0;
  }

  reset() {
    this.phase = 0;
    this.wGrab = 0;
  }

  /** @param {WifeAnimState} s */
  update(s) {
    const { dt, time } = s;
    this.phase += (s.distanceDelta / (2.0 + s.speed * 0.06)) * Math.PI * 2;
    const r = this.runP;
    runPose(r, this.phase, Math.min(1, 0.35 + s.speed / 12));
    r[P.armRX] = 2.7 + Math.sin(time * 9) * 0.15;
    r[P.armRZ] = 0.25;
    r[P.elbowRX] = 0.5;
    r[P.torsoX] = -0.12;

    const g = this.grabP;
    runPose(g, time * 4, 0.25);
    g[P.torsoX] = 0.05;
    g[P.headX] = 0.05;
    g[P.armLX] = 1.5;
    g[P.armLZ] = 0.05;
    g[P.elbowLX] = 0.1;
    g[P.armRX] = 2.6 + Math.sin(time * 7) * 0.25;
    g[P.armRZ] = 0.3;
    g[P.elbowRX] = 0.4 + Math.sin(time * 7) * 0.2;

    this.wGrab += ((s.mode === 'grab' ? 1 : 0) - this.wGrab) * damp(8, dt);
    blendPose(this.pose, r, g, this.wGrab);
    this.rig.applyPose(this.pose);

    const buzz = s.ring > 0 ? Math.sin(time * 60) * 0.25 * s.ring : 0;
    this.phone.rotation.set(-0.4, 0, buzz);
    const flash = s.ring > 0 && Math.sin(time * 18) > 0 ? 1 : 0;
    this.phoneMaterial.emissiveIntensity = 0.3 + flash * 1.6 * s.ring;
  }

  dispose() {
    this.phone.geometry.dispose();
    this.phoneMaterial.dispose();
    this.rig.dispose();
  }
}
