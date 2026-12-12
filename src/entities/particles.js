import * as THREE from 'three';
import { createInstancedMesh } from '../core/instancePool.js';

const CAPACITY = 400;
const NO_OPTS = {};
const PUFF = { speed: 1.8, up: 1.2, size: 0.22, life: 0.55, gravity: 3 };
const SPLASH = { speed: 3.5, up: 6, size: 0.2, life: 0.9, gravity: 14, spread: 0.8 };
const SPLASH_FOAM = { speed: 2, up: 4, size: 0.28, life: 0.7, gravity: 10, spread: 0.6 };
const SPARKLE = { speed: 2.4, up: 2.2, size: 0.12, life: 0.45, gravity: 2, spread: 0.2 };

/**
 * Pooled low-poly particles (sand puffs, splashes, sparkles) in one `InstancedMesh`.
 * State lives in typed arrays; live particles stay dense in `[0, count)`.
 */
export class Particles {
  /**
   * @param {THREE.Object3D} parent
   * @param {THREE.Material} material
   */
  constructor(parent, material) {
    this.mesh = createInstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), material, CAPACITY, {
      colors: true,
    });
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(this.mesh);
    this.count = 0;
    this.pos = new Float32Array(CAPACITY * 3);
    this.vel = new Float32Array(CAPACITY * 3);
    this.life = new Float32Array(CAPACITY);
    this.maxLife = new Float32Array(CAPACITY);
    this.size = new Float32Array(CAPACITY);
    this.gravity = new Float32Array(CAPACITY);
    this.color = new THREE.Color();
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} count
   * @param {THREE.ColorRepresentation} color
   * @param {{ speed?: number, up?: number, size?: number, life?: number, gravity?: number, spread?: number }} [opts]
   */
  emit(x, y, z, count, color, opts = NO_OPTS) {
    const speed = opts.speed ?? 2;
    const up = opts.up ?? 2;
    const size = opts.size ?? 0.18;
    const life = opts.life ?? 0.6;
    const gravity = opts.gravity ?? 9;
    const spread = opts.spread ?? 0.3;
    this.color.set(color);
    for (let n = 0; n < count && this.count < CAPACITY; n++) {
      const i = this.count++;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.pos[i * 3] = x + (Math.random() - 0.5) * spread;
      this.pos[i * 3 + 1] = y + Math.random() * spread * 0.5;
      this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * spread;
      this.vel[i * 3] = Math.cos(a) * s;
      this.vel[i * 3 + 1] = up * (0.5 + Math.random() * 0.7);
      this.vel[i * 3 + 2] = Math.sin(a) * s;
      this.maxLife[i] = life * (0.7 + Math.random() * 0.5);
      this.life[i] = this.maxLife[i];
      this.size[i] = size * (0.6 + Math.random() * 0.8);
      this.gravity[i] = gravity;
      this.mesh.setColorAt(i, this.color);
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} z
   */
  puff(x, y, z, count = 8) {
    this.emit(x, y + 0.05, z, count, 0xead7a8, PUFF);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} z
   */
  splash(x, y, z) {
    this.emit(x, y, z, 36, 0xbff3ff, SPLASH);
    this.emit(x, y, z, 14, 0xffffff, SPLASH_FOAM);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {THREE.ColorRepresentation} color
   * @param {number} count
   */
  sparkle(x, y, z, color, count = 6) {
    this.emit(x, y, z, count, color, SPARKLE);
  }

  /** @param {number} dt */
  update(dt) {
    const e = this.mesh.instanceMatrix.array;
    const colors = /** @type {THREE.InstancedBufferAttribute} */ (this.mesh.instanceColor).array;
    let i = 0;
    while (i < this.count) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        const last = --this.count;
        if (i !== last) {
          this.pos.copyWithin(i * 3, last * 3, last * 3 + 3);
          this.vel.copyWithin(i * 3, last * 3, last * 3 + 3);
          this.life[i] = this.life[last];
          this.maxLife[i] = this.maxLife[last];
          this.size[i] = this.size[last];
          this.gravity[i] = this.gravity[last];
          colors.copyWithin(i * 3, last * 3, last * 3 + 3);
        }
        continue;
      }
      const p = i * 3;
      this.vel[p + 1] -= this.gravity[i] * dt;
      this.vel[p] *= 1 - 1.5 * dt;
      this.vel[p + 2] *= 1 - 1.5 * dt;
      this.pos[p] += this.vel[p] * dt;
      this.pos[p + 1] += this.vel[p + 1] * dt;
      this.pos[p + 2] += this.vel[p + 2] * dt;
      const s = this.size[i] * Math.min(1, (this.life[i] / this.maxLife[i]) * 1.6);
      const o = i * 16;
      e[o] = s;
      e[o + 1] = 0;
      e[o + 2] = 0;
      e[o + 3] = 0;
      e[o + 4] = 0;
      e[o + 5] = s;
      e[o + 6] = 0;
      e[o + 7] = 0;
      e[o + 8] = 0;
      e[o + 9] = 0;
      e[o + 10] = s;
      e[o + 11] = 0;
      e[o + 12] = this.pos[p];
      e[o + 13] = this.pos[p + 1];
      e[o + 14] = this.pos[p + 2];
      e[o + 15] = 1;
      i++;
    }
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      /** @type {THREE.InstancedBufferAttribute} */ (this.mesh.instanceColor).needsUpdate = true;
    }
  }

  /**
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    for (let i = 0; i < this.count; i++) {
      this.pos[i * 3] -= dx;
      this.pos[i * 3 + 2] -= dz;
    }
  }

  clear() {
    this.count = 0;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
