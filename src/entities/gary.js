import * as THREE from 'three';
import { box, cyl, mergeParts, paintVertices, torus } from '../core/geometry.js';
import {
  CharacterRig,
  P,
  blendPose,
  blendUpperBody,
  createPose,
  damp,
  runPose,
} from './character.js';

const SKIN = 0xf3b88f;
const SUNBURN = 0xee9474;
const SHIRT = 0xf9f9f4;
const SHIRT_SHADE = 0xdfe3ea;
const TROUSERS = 0x3a4863;
const CUFF = 0x55678c;
const BELT = 0x3b2a1e;
const BUCKLE = 0xf2c14e;
const TIE = 0xd7263d;
const TIE_STRIPE = 0xffd23f;
const HAIR = 0x5b3a1e;
const DARK = 0x1d1d22;
const MOUTH = 0x7d1d2c;
const CHEEK = 0xf58f8f;

/**
 * @typedef {object} GaryAnimState
 * @property {number} dt
 * @property {number} time
 * @property {number} distanceDelta metres covered this frame (drives the stride)
 * @property {number} speed
 * @property {'title' | 'run' | 'caught' | 'water'} mode
 * @property {boolean} airborne
 * @property {number} vy
 * @property {boolean} sliding
 * @property {number} stumble wobble strength 0..1
 * @property {number} lean extra roll from lane changes and turns (radians)
 * @property {boolean} magnet
 * @property {boolean} shield
 * @property {boolean} hidden invulnerability blink
 */

function pelvisGeometry() {
  return mergeParts([
    { geometry: box(0.38, 0.2, 0.25), color: TROUSERS, position: [0, 0.04, 0] },
    { geometry: box(0.39, 0.05, 0.26), color: BELT, position: [0, 0.135, 0] },
    { geometry: box(0.07, 0.045, 0.02), color: BUCKLE, position: [0, 0.135, -0.135] },
  ]);
}

function thighGeometry() {
  return mergeParts([
    { geometry: box(0.155, 0.46, 0.18), color: TROUSERS, position: [0, -0.22, 0] },
  ]);
}

function shinGeometry() {
  return mergeParts([
    { geometry: box(0.175, 0.12, 0.195), color: CUFF, position: [0, -0.04, 0] },
    { geometry: box(0.115, 0.32, 0.125), color: SKIN, position: [0, -0.25, 0] },
    { geometry: box(0.12, 0.07, 0.25), color: SKIN, position: [0, -0.445, -0.05] },
  ]);
}

function torsoGeometry() {
  return mergeParts([
    { geometry: box(0.44, 0.52, 0.27), color: SHIRT, position: [0, 0.27, 0] },
    { geometry: box(0.38, 0.24, 0.08), color: SHIRT, position: [0, 0.14, -0.15] },
    { geometry: box(0.02, 0.44, 0.012), color: SHIRT_SHADE, position: [0, 0.28, -0.137] },
    { geometry: box(0.09, 0.1, 0.012), color: SHIRT_SHADE, position: [-0.11, 0.36, -0.138] },
    { geometry: box(0.016, 0.1, 0.016), color: 0x2f6fde, position: [-0.085, 0.4, -0.146] },
    {
      geometry: box(0.13, 0.07, 0.03),
      color: SHIRT,
      position: [-0.07, 0.52, -0.12],
      rotation: [0.3, 0, 0.45],
    },
    {
      geometry: box(0.13, 0.07, 0.03),
      color: SHIRT,
      position: [0.07, 0.52, -0.12],
      rotation: [0.3, 0, -0.45],
    },
    { geometry: box(0.16, 0.06, 0.2), color: SKIN, position: [0, 0.525, -0.02] },
  ]);
}

function headGeometry() {
  return mergeParts([
    { geometry: cyl(0.065, 0.07, 0.1, 6), color: SKIN, position: [0, 0.04, 0] },
    { geometry: box(0.25, 0.27, 0.25), color: SKIN, position: [0, 0.2, 0] },
    { geometry: box(0.265, 0.07, 0.23), color: HAIR, position: [0, 0.345, 0.02] },
    { geometry: box(0.265, 0.17, 0.06), color: HAIR, position: [0, 0.27, 0.105] },
    { geometry: box(0.03, 0.11, 0.18), color: HAIR, position: [-0.132, 0.28, 0.03] },
    { geometry: box(0.03, 0.11, 0.18), color: HAIR, position: [0.132, 0.28, 0.03] },
    { geometry: box(0.04, 0.07, 0.05), color: SKIN, position: [-0.137, 0.2, 0.01] },
    { geometry: box(0.04, 0.07, 0.05), color: SKIN, position: [0.137, 0.2, 0.01] },
    { geometry: box(0.05, 0.022, 0.012), color: DARK, position: [-0.056, 0.236, -0.127] },
    { geometry: box(0.05, 0.022, 0.012), color: DARK, position: [0.056, 0.236, -0.127] },
    {
      geometry: box(0.06, 0.016, 0.01),
      color: HAIR,
      position: [-0.056, 0.282, -0.128],
      rotation: [0, 0, 0.18],
    },
    {
      geometry: box(0.06, 0.016, 0.01),
      color: HAIR,
      position: [0.056, 0.282, -0.128],
      rotation: [0, 0, -0.18],
    },
    { geometry: box(0.05, 0.065, 0.055), color: SUNBURN, position: [0, 0.188, -0.145] },
    { geometry: box(0.17, 0.065, 0.012), color: MOUTH, position: [0, 0.112, -0.127] },
    { geometry: box(0.15, 0.03, 0.014), color: 0xffffff, position: [0, 0.128, -0.129] },
    {
      geometry: box(0.04, 0.02, 0.012),
      color: MOUTH,
      position: [-0.088, 0.135, -0.127],
      rotation: [0, 0, -0.6],
    },
    {
      geometry: box(0.04, 0.02, 0.012),
      color: MOUTH,
      position: [0.088, 0.135, -0.127],
      rotation: [0, 0, 0.6],
    },
    { geometry: box(0.045, 0.03, 0.01), color: CHEEK, position: [-0.092, 0.165, -0.127] },
    { geometry: box(0.045, 0.03, 0.01), color: CHEEK, position: [0.092, 0.165, -0.127] },
  ]);
}

function upperArmGeometry() {
  return mergeParts([{ geometry: box(0.13, 0.3, 0.14), color: SHIRT, position: [0, -0.13, 0] }]);
}

function forearmGeometry() {
  return mergeParts([
    { geometry: box(0.145, 0.075, 0.155), color: SHIRT, position: [0, -0.01, 0] },
    { geometry: box(0.1, 0.23, 0.105), color: SKIN, position: [0, -0.15, 0] },
    { geometry: box(0.105, 0.1, 0.08), color: SKIN, position: [0, -0.31, 0] },
  ]);
}

function tieGeometry() {
  return mergeParts([
    { geometry: box(0.075, 0.065, 0.045), color: TIE, position: [0, -0.02, 0] },
    { geometry: box(0.085, 0.36, 0.022), color: TIE, position: [0, -0.22, 0] },
    { geometry: box(0.087, 0.03, 0.024), color: TIE_STRIPE, position: [0, -0.15, 0] },
    { geometry: box(0.087, 0.03, 0.024), color: TIE_STRIPE, position: [0, -0.28, 0] },
    {
      geometry: box(0.06, 0.06, 0.022),
      color: TIE,
      position: [0, -0.4, 0],
      rotation: [0, 0, Math.PI / 4],
    },
  ]);
}

function sunglassesGeometry() {
  return mergeParts([
    { geometry: box(0.1, 0.06, 0.02), color: 0x111111, position: [-0.058, 0.236, -0.14] },
    { geometry: box(0.1, 0.06, 0.02), color: 0x111111, position: [0.058, 0.236, -0.14] },
    { geometry: box(0.25, 0.018, 0.022), color: 0xff3d8b, position: [0, 0.27, -0.14] },
    { geometry: box(0.015, 0.018, 0.2), color: 0xff3d8b, position: [-0.13, 0.26, -0.04] },
    { geometry: box(0.015, 0.018, 0.2), color: 0xff3d8b, position: [0.13, 0.26, -0.04] },
  ]);
}

function lifeRingGeometry() {
  return paintVertices(torus(0.36, 0.085, 6, 20), (x, _y, z) => {
    const quadrant = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 8);
    return quadrant % 2 === 0 ? 0xe8283c : 0xffffff;
  });
}

export class Gary {
  /**
   * @param {THREE.Material} material flat vertex-coloured character material
   * @param {THREE.Material} depthMaterial shadow-pass material for character meshes
   */
  constructor(material, depthMaterial) {
    this.rig = new CharacterRig({
      material,
      depthMaterial,
      hipY: 0.93,
      hipX: 0.1,
      thighLength: 0.45,
      waistY: 0.95,
      neckY: 0.54,
      shoulderX: 0.275,
      shoulderY: 0.47,
      upperArmLength: 0.28,
      pelvis: pelvisGeometry(),
      thigh: thighGeometry(),
      shin: shinGeometry(),
      torso: torsoGeometry(),
      head: headGeometry(),
      upperArm: upperArmGeometry(),
      forearm: forearmGeometry(),
    });
    this.root = this.rig.root;

    this.tie = new THREE.Group();
    this.tie.position.set(0, 0.49, -0.15);
    this.rig.torso.add(this.tie);
    this.rig.addMesh(this.tie, tieGeometry());

    this.sunglasses = this.rig.addMesh(this.rig.neck, sunglassesGeometry());
    this.sunglasses.visible = false;
    const ringGeometry = lifeRingGeometry();
    this.lifeRing = this.rig.addMesh(this.rig.body, ringGeometry);
    this.lifeRing.rotation.x = Math.PI / 2;
    this.lifeRing.position.y = 0.98;
    this.lifeRing.visible = false;

    this.pose = createPose();
    this.base = createPose();
    this.jumpPose = createPose();
    this.slidePose = createPose();
    this.joyPose = createPose();
    this.stumblePose = createPose();
    this.endPose = createPose();
    this.phase = 0;
    this.wAir = 0;
    this.wSlide = 0;
    this.wJoy = 0;
    this.wStumble = 0;
    this.wEnd = 0;
    this.joyCooldown = 4;
    this.joyLeft = 0;
  }

  reset() {
    this.phase = 0;
    this.wAir = 0;
    this.wSlide = 0;
    this.wJoy = 0;
    this.wStumble = 0;
    this.wEnd = 0;
    this.joyCooldown = 4;
    this.joyLeft = 0;
  }

  /** @param {GaryAnimState} s */
  update(s) {
    const { dt, time } = s;
    const cycle = 2.4 + s.speed * 0.07;
    this.phase += (s.distanceDelta / cycle) * Math.PI * 2;

    const canJoy = (s.mode === 'run' || s.mode === 'title') && !s.airborne && !s.sliding;
    this.joyCooldown -= dt;
    if (this.joyCooldown <= 0 && canJoy && s.stumble <= 0) {
      this.joyLeft = 1.3;
      this.joyCooldown = 5 + Math.random() * 7;
    }
    this.joyLeft = Math.max(0, this.joyLeft - dt);

    const base = this.base;
    if (s.mode === 'title') {
      runPose(base, 0, 0);
      base[P.bodyY] = Math.sin(time * 2.2) * 0.01;
      base[P.torsoX] = 0.02;
      base[P.armLZ] = -0.18;
      base[P.armRZ] = 0.18;
      base[P.elbowLX] = 0.2;
      base[P.elbowRX] = 0.2;
      base[P.headX] = Math.sin(time * 0.9) * 0.05;
    } else {
      runPose(base, this.phase, 1);
    }

    const j = this.jumpPose;
    const tuck = Math.min(1, Math.max(0, 0.6 + s.vy * 0.06));
    j[P.bodyY] = 0.05;
    j[P.bodyX] = 0;
    j[P.bodyZ] = 0;
    j[P.torsoX] = -0.15;
    j[P.torsoY] = 0;
    j[P.torsoZ] = 0;
    j[P.headX] = -0.1;
    j[P.headY] = 0;
    j[P.thighLX] = 0.7 + 0.6 * tuck;
    j[P.thighRX] = 0.5 + 0.6 * tuck;
    j[P.thighLZ] = -0.08;
    j[P.thighRZ] = 0.08;
    j[P.kneeLX] = -0.8 - 0.9 * tuck;
    j[P.kneeRX] = -0.9 - 0.9 * tuck;
    j[P.armLX] = 0.6;
    j[P.armRX] = 0.6;
    j[P.armLZ] = -1.25;
    j[P.armRZ] = 1.25;
    j[P.elbowLX] = 0.5;
    j[P.elbowRX] = 0.5;

    const sl = this.slidePose;
    sl[P.bodyY] = -0.66;
    sl[P.bodyX] = 0;
    sl[P.bodyZ] = 0;
    sl[P.torsoX] = 1.0;
    sl[P.torsoY] = 0;
    sl[P.torsoZ] = 0;
    sl[P.headX] = -0.8;
    sl[P.headY] = 0;
    sl[P.thighLX] = 1.45;
    sl[P.thighRX] = 1.25;
    sl[P.thighLZ] = -0.06;
    sl[P.thighRZ] = 0.06;
    sl[P.kneeLX] = -0.15;
    sl[P.kneeRX] = -0.9;
    sl[P.armLX] = 0.5;
    sl[P.armRX] = 0.5;
    sl[P.armLZ] = -1.0;
    sl[P.armRZ] = 1.0;
    sl[P.elbowLX] = 0.4;
    sl[P.elbowRX] = 0.4;

    const joy = this.joyPose;
    const wave = Math.sin(time * 14) * 0.15;
    joy[P.torsoX] = 0.05;
    joy[P.torsoY] = 0;
    joy[P.torsoZ] = 0;
    joy[P.headX] = -0.3;
    joy[P.headY] = 0;
    joy[P.armLX] = 2.9;
    joy[P.armRX] = 2.9;
    joy[P.armLZ] = -0.45 + wave;
    joy[P.armRZ] = 0.45 + wave;
    joy[P.elbowLX] = 0.25;
    joy[P.elbowRX] = 0.25;

    const st = this.stumblePose;
    st[P.torsoX] = 0.35;
    st[P.torsoY] = Math.sin(time * 19) * 0.3;
    st[P.torsoZ] = 0;
    st[P.headX] = -0.2;
    st[P.headY] = Math.sin(time * 23) * 0.3;
    st[P.armLX] = 1.2 + Math.sin(time * 21) * 0.8;
    st[P.armRX] = 1.2 + Math.sin(time * 21 + 2) * 0.8;
    st[P.armLZ] = -1.1 + Math.sin(time * 17) * 0.4;
    st[P.armRZ] = 1.1 + Math.sin(time * 17 + 1) * 0.4;
    st[P.elbowLX] = 0.6;
    st[P.elbowRX] = 0.6;

    const end = this.endPose;
    if (s.mode === 'water') {
      runPose(end, time * 9, 0.35);
      end[P.bodyY] = 0.02;
      end[P.torsoX] = 0.1;
      end[P.headX] = -0.15;
      end[P.armLX] = 2.6 + Math.sin(time * 9) * 0.35;
      end[P.armRX] = 2.6 + Math.sin(time * 9 + 1.5) * 0.35;
      end[P.armLZ] = -0.5;
      end[P.armRZ] = 0.5;
      end[P.elbowLX] = 0.3;
      end[P.elbowRX] = 0.3;
    } else {
      runPose(end, time * 16, 0.55);
      end[P.bodyY] = 0.1;
      end[P.torsoX] = 0.45;
      end[P.headX] = -0.35;
      end[P.armLX] = 1.3 + Math.sin(time * 12) * 0.5;
      end[P.armRX] = 1.3 + Math.sin(time * 12 + 2.2) * 0.5;
      end[P.armLZ] = -0.6;
      end[P.armRZ] = 0.6;
      end[P.elbowLX] = 0.4;
      end[P.elbowRX] = 0.4;
    }

    const ending = s.mode === 'caught' || s.mode === 'water';
    this.wAir += ((s.airborne && !ending ? 1 : 0) - this.wAir) * damp(14, dt);
    this.wSlide += ((s.sliding && !ending ? 1 : 0) - this.wSlide) * damp(18, dt);
    this.wJoy += ((this.joyLeft > 0 ? 1 : 0) - this.wJoy) * damp(9, dt);
    this.wStumble += ((s.stumble > 0 ? 1 : 0) - this.wStumble) * damp(20, dt);
    this.wEnd += ((ending ? 1 : 0) - this.wEnd) * damp(10, dt);

    const p = this.pose;
    blendPose(p, base, j, this.wAir);
    blendPose(p, p, sl, this.wSlide);
    blendUpperBody(p, p, joy, this.wJoy * (1 - this.wSlide));
    blendUpperBody(p, p, st, this.wStumble);
    blendPose(p, p, end, this.wEnd);
    p[P.bodyZ] += s.lean + Math.sin(time * 26) * 0.28 * s.stumble;
    this.rig.applyPose(p);

    const flap = s.mode === 'run' ? Math.min(1, s.speed / 14) : 0.15;
    this.tie.rotation.set(
      0.25 + flap * (0.2 + Math.sin(time * 13) * 0.18),
      0,
      flap * (0.75 + Math.sin(time * 17) * 0.35) + Math.sin(time * 2) * 0.05,
    );
    this.sunglasses.visible = s.magnet;
    this.lifeRing.visible = s.shield;
    this.lifeRing.rotation.z = time * 1.5;
    this.rig.body.visible = !s.hidden;
  }

  dispose() {
    this.rig.dispose();
  }
}
