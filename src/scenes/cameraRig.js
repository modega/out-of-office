import * as THREE from 'three';
import { damp } from '../entities/character.js';

export const BASE_FOV = 62;
export const DASH_FOV = 76;
const FOLLOW_DISTANCE = 6.3;
const FOLLOW_HEIGHT = 3.3;
const TURN_DURATION = 0.25;
const TITLE_BLEND_TIME = 0.9;
const CAUGHT_TIME = 1.5;

/**
 * @param {number} t
 */
function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** @typedef {'title' | 'follow' | 'caught'} RigMode */

/**
 * Third-person camera: follows behind Gary, eases around 90° turns in 0.25 s, shakes on impacts,
 * widens the FOV during a dash, frames the title shot and orbits for the caught scene.
 */
export class CameraRig {
  /** @param {THREE.PerspectiveCamera} camera */
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.turnFrom = 0;
    this.turnTo = 0;
    this.turnT = 1;
    this.trauma = 0;
    this.fov = BASE_FOV;
    /** @type {RigMode} */
    this.mode = 'title';
    this.titleBlend = 0;
    this.caughtT = 0;
    this.orbitExtra = 0;
    this.position = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this._followPos = new THREE.Vector3();
    this._followLook = new THREE.Vector3();
    this._titlePos = new THREE.Vector3();
    this._titleLook = new THREE.Vector3();
  }

  /** @param {number} yaw */
  snap(yaw) {
    this.yaw = yaw;
    this.turnFrom = yaw;
    this.turnTo = yaw;
    this.turnT = 1;
    this.trauma = 0;
    this.caughtT = 0;
    this.orbitExtra = 0;
  }

  /** @param {number} toYaw */
  beginTurn(toYaw) {
    this.turnFrom = this.yaw;
    this.turnTo = toYaw;
    this.turnT = 0;
  }

  /** @param {number} amount 0..1 */
  shake(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** @param {RigMode} mode */
  setMode(mode) {
    if (mode === 'follow' && this.mode === 'title') this.titleBlend = 0;
    if (mode === 'caught') {
      this.caughtT = 0;
      this.orbitExtra = 0;
    }
    this.mode = mode;
  }

  /**
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    this.camera.position.x -= dx;
    this.camera.position.z -= dz;
  }

  /**
   * @param {number} dt
   * @param {number} time
   * @param {THREE.Vector3} anchor point on the deck under/near Gary
   * @param {number} garyY Gary's feet height (jumps)
   * @param {boolean} dashing
   */
  update(dt, time, anchor, garyY, dashing) {
    if (this.turnT < 1) {
      this.turnT = Math.min(1, this.turnT + dt / TURN_DURATION);
      this.yaw = this.turnFrom + (this.turnTo - this.turnFrom) * easeInOut(this.turnT);
    }
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = -fz;
    const rz = fx;

    const followPos = this._followPos.set(
      anchor.x - fx * FOLLOW_DISTANCE,
      anchor.y + FOLLOW_HEIGHT + garyY * 0.4,
      anchor.z - fz * FOLLOW_DISTANCE,
    );
    const followLook = this._followLook.set(
      anchor.x + fx * 8,
      anchor.y + 1.0 + garyY * 0.5,
      anchor.z + fz * 8,
    );

    if (this.mode === 'caught') {
      this.caughtT += dt;
      if (this.caughtT > CAUGHT_TIME) this.orbitExtra += dt * 0.12;
      const k = easeInOut(Math.min(1, this.caughtT / CAUGHT_TIME));
      const angle = k * 2.45 + this.orbitExtra;
      const dist = FOLLOW_DISTANCE + (4.3 - FOLLOW_DISTANCE) * k;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      // Rotate the "behind Gary" offset around the vertical axis.
      const bx = -fx * c + -rx * s;
      const bz = -fz * c + -rz * s;
      this.position.set(
        anchor.x + bx * dist,
        anchor.y + FOLLOW_HEIGHT + (1.7 - FOLLOW_HEIGHT) * k,
        anchor.z + bz * dist,
      );
      this.look.set(anchor.x - fx * 0.45, anchor.y + 1.05 + garyY * 0.5, anchor.z - fz * 0.45);
    } else if (this.mode === 'title') {
      this.titlePose(anchor, fx, fz, rx, rz, time);
      this.position.copy(this._titlePos);
      this.look.copy(this._titleLook);
    } else {
      if (this.titleBlend < 1) {
        this.titleBlend = Math.min(1, this.titleBlend + dt / TITLE_BLEND_TIME);
        const k = easeInOut(this.titleBlend);
        this.titlePose(anchor, fx, fz, rx, rz, time);
        this.position.lerpVectors(this._titlePos, followPos, k);
        this.look.lerpVectors(this._titleLook, followLook, k);
      } else {
        this.position.copy(followPos);
        this.look.copy(followLook);
      }
    }

    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const shake = this.trauma * this.trauma * 0.45;
    if (shake > 0) {
      this.position.x += Math.sin(time * 41.3) * shake;
      this.position.y += Math.sin(time * 37.1 + 1.3) * shake;
      this.position.z += Math.sin(time * 29.7 + 2.1) * shake;
    }
    this.camera.position.copy(this.position);
    this.camera.lookAt(this.look);

    const targetFov = dashing && this.mode === 'follow' ? DASH_FOV : BASE_FOV;
    this.fov += (targetFov - this.fov) * damp(5, dt);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  /**
   * @param {THREE.Vector3} anchor
   * @param {number} fx
   * @param {number} fz
   * @param {number} rx
   * @param {number} rz
   * @param {number} time
   */
  titlePose(anchor, fx, fz, rx, rz, time) {
    const sway = Math.sin(time * 0.35) * 0.6;
    this._titlePos.set(
      anchor.x + fx * 4.4 + rx * (1.7 + sway),
      anchor.y + 1.55,
      anchor.z + fz * 4.4 + rz * (1.7 + sway),
    );
    // Seen from the front, Gary's right is screen-left: looking past his right side puts him on the
    // right of the frame, clear of the title card.
    this._titleLook.set(anchor.x + rx * 1.7, anchor.y + 1.05, anchor.z + rz * 1.7);
  }
}
