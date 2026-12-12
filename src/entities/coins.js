import { cyl, mergeParts } from '../core/geometry.js';
import { InstancePool, createInstancedMesh } from '../core/instancePool.js';
import { createTrackPlaced } from './boardwalk.js';

/** @typedef {import('./boardwalk.js').LegRef} LegRef */
/**
 * @typedef {import('./boardwalk.js').TrackPlaced & {
 *   lane: number,
 *   lateral: number,
 *   trackY: number,
 *   phase: number,
 *   attracted: boolean,
 * }} Coin
 */

const CAPACITY = 480;

function coinGeometry() {
  return mergeParts([
    { geometry: cyl(0.3, 0.3, 0.07, 14), color: 0xffc23a, rotation: [Math.PI / 2, 0, 0] },
    { geometry: cyl(0.2, 0.2, 0.085, 14), color: 0xffe27a, rotation: [Math.PI / 2, 0, 0] },
    { geometry: cyl(0.06, 0.06, 0.095, 6), color: 0xf0a020, rotation: [Math.PI / 2, 0, 0] },
  ]);
}

/** @returns {Coin} */
function createCoin() {
  return { ...createTrackPlaced(), lane: 0, lateral: 0, trackY: 0, phase: 0, attracted: false };
}

/**
 * All coins share one `InstancedMesh` (§7). Gameplay positions are kept in track space
 * (`d`, `lateral`, `trackY`) so the magnet can pull them; world positions follow from the leg.
 */
export class Coins {
  /**
   * @param {import('three').Object3D} parent
   * @param {{ coin: import('three').Material }} materials
   */
  constructor(parent, materials) {
    const mesh = createInstancedMesh(coinGeometry(), materials.coin, CAPACITY);
    parent.add(mesh);
    /** @type {InstancePool<Coin>} */
    this.pool = new InstancePool(mesh, createCoin);
  }

  /**
   * @param {LegRef} leg
   * @param {number} d
   * @param {number} lane
   * @param {number} lateral
   * @param {number} y
   */
  spawn(leg, d, lane, lateral, y) {
    const c = this.pool.spawn();
    if (!c) return null;
    c.leg = leg;
    c.d = d;
    c.lane = lane;
    c.lateral = lateral;
    c.trackY = y;
    c.phase = d * 0.37;
    c.attracted = false;
    c.x = leg.frame.x(d, lateral);
    c.z = leg.frame.z(d, lateral);
    c.y = y;
    c.sx = c.sy = c.sz = 1;
    c.yaw = 0;
    return c;
  }

  /** @param {Coin} c */
  release(c) {
    this.pool.despawn(c);
  }

  /** @param {number} time */
  update(time) {
    const pool = this.pool;
    for (let i = 0; i < pool.count; i++) {
      const c = pool.at(i);
      if (c.attracted && c.leg) {
        c.x = c.leg.frame.x(c.d, c.lateral);
        c.z = c.leg.frame.z(c.d, c.lateral);
        c.y = c.trackY;
      } else {
        c.y = c.trackY + Math.sin(time * 3 + c.phase) * 0.08;
      }
      c.yaw = time * 3.4 + c.phase;
      pool.write(c);
    }
    pool.flush();
  }

  /** @param {number} minD */
  despawnBehind(minD) {
    const pool = this.pool;
    for (let i = pool.count - 1; i >= 0; i--) {
      const c = pool.at(i);
      if (c.d < minD) pool.despawn(c);
    }
  }

  /** @param {LegRef} leg */
  despawnLeg(leg) {
    const pool = this.pool;
    for (let i = pool.count - 1; i >= 0; i--) {
      const c = pool.at(i);
      if (c.leg === leg) pool.despawn(c);
    }
  }

  clear() {
    this.pool.clear();
  }

  /**
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    this.pool.shift(dx, dz);
  }
}
