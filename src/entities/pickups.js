import * as THREE from 'three';
import {
  box,
  cone,
  cyl,
  ico,
  mergeColoured,
  mergeParts,
  paintVertices,
  torus,
} from '../core/geometry.js';
import { InstancePool, createInstancedMesh } from '../core/instancePool.js';
import { POWERUP_TYPES } from '../systems/powerups.js';
import { createTrackPlaced, placeOwner } from './boardwalk.js';

/** @typedef {import('./boardwalk.js').LegRef} LegRef */
/** @typedef {import('./boardwalk.js').TrackPlaced} TrackPlaced */
/** @typedef {import('../systems/powerups.js').PowerupType} PowerupType */
/**
 * @typedef {TrackPlaced & {
 *   type: PowerupType,
 *   lane: number,
 *   lateral: number,
 *   trackY: number,
 *   phase: number,
 *   halo: TrackPlaced | null,
 * }} Pickup
 */

/** @type {Record<PowerupType, number>} */
export const POWERUP_COLORS = {
  magnet: 0xff3d8b,
  shield: 0xff5050,
  multiplier: 0xffb020,
  dash: 0x7ee05a,
};

function sunglassesGeometry() {
  const PINK = 0xff3d8b;
  const LENS = 0x15151a;
  return mergeParts([
    {
      geometry: cyl(0.21, 0.21, 0.04, 12),
      color: PINK,
      position: [-0.22, 0, 0.01],
      rotation: [Math.PI / 2, 0, 0],
    },
    {
      geometry: cyl(0.21, 0.21, 0.04, 12),
      color: PINK,
      position: [0.22, 0, 0.01],
      rotation: [Math.PI / 2, 0, 0],
    },
    {
      geometry: cyl(0.17, 0.17, 0.05, 12),
      color: LENS,
      position: [-0.22, 0, 0],
      rotation: [Math.PI / 2, 0, 0],
    },
    {
      geometry: cyl(0.17, 0.17, 0.05, 12),
      color: LENS,
      position: [0.22, 0, 0],
      rotation: [Math.PI / 2, 0, 0],
    },
    { geometry: box(0.12, 0.05, 0.04), color: PINK, position: [0, 0.07, 0] },
    { geometry: box(0.035, 0.035, 0.4), color: PINK, position: [-0.42, 0.06, 0.2] },
    { geometry: box(0.035, 0.035, 0.4), color: PINK, position: [0.42, 0.06, 0.2] },
    { geometry: box(0.06, 0.06, 0.06), color: 0xffffff, position: [-0.28, 0.07, -0.03] },
  ]);
}

function lifeRingGeometry() {
  const ring = paintVertices(torus(0.3, 0.1, 6, 20), (x, y) => {
    const q = Math.floor(((Math.atan2(y, x) + Math.PI) / (Math.PI * 2)) * 8);
    return q % 2 === 0 ? 0xe8283c : 0xffffff;
  });
  return mergeColoured([{ geometry: ring }]);
}

function cocktailGeometry() {
  return mergeParts([
    { geometry: cyl(0.15, 0.17, 0.03, 10), color: 0xd8f3ff, position: [0, -0.34, 0] },
    { geometry: cyl(0.025, 0.025, 0.26, 6), color: 0xd8f3ff, position: [0, -0.2, 0] },
    {
      geometry: cone(0.25, 0.34, 10),
      color: 0xbfe9ff,
      position: [0, 0.1, 0],
      rotation: [Math.PI, 0, 0],
    },
    {
      geometry: cone(0.21, 0.26, 10),
      color: 0xff8c42,
      position: [0, 0.13, 0],
      rotation: [Math.PI, 0, 0],
    },
    { geometry: cyl(0.22, 0.22, 0.02, 10), color: 0xffb36b, position: [0, 0.27, 0] },
    {
      geometry: box(0.018, 0.4, 0.018),
      color: 0xffffff,
      position: [0.1, 0.38, 0],
      rotation: [0, 0, -0.35],
    },
    {
      geometry: cone(0.27, 0.12, 8),
      color: 0xff5fa2,
      position: [0.18, 0.58, 0],
      rotation: [0, 0, -0.35],
    },
    {
      geometry: cyl(0.08, 0.08, 0.025, 8),
      color: 0xffe14d,
      position: [-0.22, 0.28, 0],
      rotation: [Math.PI / 2, 0, 0.3],
    },
    { geometry: ico(0.045, 0), color: 0xe8283c, position: [-0.05, 0.32, 0.05] },
  ]);
}

function coconutGeometry() {
  return mergeParts([
    { geometry: ico(0.28, 1), color: 0x6b4423 },
    { geometry: box(0.06, 0.06, 0.03), color: 0x2b1a0e, position: [-0.08, 0.14, -0.24] },
    { geometry: box(0.06, 0.06, 0.03), color: 0x2b1a0e, position: [0.08, 0.14, -0.24] },
    { geometry: box(0.06, 0.06, 0.03), color: 0x2b1a0e, position: [0, 0.03, -0.27] },
    {
      geometry: cyl(0.025, 0.025, 0.42, 6),
      color: 0xffe14d,
      position: [0.1, 0.36, 0],
      rotation: [0, 0, -0.3],
    },
    {
      geometry: box(0.22, 0.03, 0.1),
      color: 0x2fa84f,
      position: [-0.12, 0.27, 0.05],
      rotation: [0, 0.4, 0.5],
    },
  ]);
}

/** @type {Record<PowerupType, () => THREE.BufferGeometry>} */
const BUILDERS = {
  magnet: sunglassesGeometry,
  shield: lifeRingGeometry,
  multiplier: cocktailGeometry,
  dash: coconutGeometry,
};

/** @returns {Pickup} */
function createPickup() {
  return {
    ...createTrackPlaced(),
    type: 'magnet',
    lane: 0,
    lateral: 0,
    trackY: 0,
    phase: 0,
    halo: null,
  };
}

const _color = new THREE.Color();

/**
 * Power-up pickups (§7): one small instanced mesh per type plus a shared glowing halo.
 */
export class Pickups {
  /**
   * @param {THREE.Object3D} parent
   * @param {{ flat: THREE.Material, halo: THREE.Material }} materials
   */
  constructor(parent, materials) {
    /** @type {Record<PowerupType, InstancePool<Pickup>>} */
    this.pools = /** @type {Record<PowerupType, InstancePool<Pickup>>} */ ({});
    for (const type of POWERUP_TYPES) {
      const mesh = createInstancedMesh(BUILDERS[type](), materials.flat, 6, { castShadow: true });
      parent.add(mesh);
      this.pools[type] = new InstancePool(mesh, createPickup);
    }
    const haloGeometry = new THREE.RingGeometry(0.42, 0.7, 24);
    haloGeometry.rotateX(-Math.PI / 2);
    const haloMesh = createInstancedMesh(haloGeometry, materials.halo, 24, { colors: true });
    haloMesh.renderOrder = 2;
    parent.add(haloMesh);
    this.halos = new InstancePool(haloMesh, createTrackPlaced);
  }

  /**
   * @param {LegRef} leg
   * @param {PowerupType} type
   * @param {number} d
   * @param {number} lane
   * @param {number} lateral
   * @param {number} y
   */
  spawn(leg, type, d, lane, lateral, y) {
    const p = this.pools[type].spawn();
    if (!p) return null;
    p.leg = leg;
    p.type = type;
    p.d = d;
    p.lane = lane;
    p.lateral = lateral;
    p.trackY = y;
    p.phase = d * 0.29;
    p.x = leg.frame.x(d, lateral);
    p.z = leg.frame.z(d, lateral);
    p.y = y;
    p.yaw = 0;
    p.sx = p.sy = p.sz = 1.25;
    p.halo = placeOwner(this.halos, leg, d, p.x, 0.04, p.z, 0);
    if (p.halo) this.halos.writeColor(p.halo, _color.set(POWERUP_COLORS[type]));
    return p;
  }

  /** @param {Pickup} p */
  release(p) {
    if (p.halo) this.halos.despawn(p.halo);
    p.halo = null;
    this.pools[p.type].despawn(p);
  }

  /** @param {number} minD */
  despawnBehind(minD) {
    for (let n = 0; n < POWERUP_TYPES.length; n++) {
      const pool = this.pools[POWERUP_TYPES[n]];
      for (let i = pool.count - 1; i >= 0; i--) {
        const p = pool.at(i);
        if (p.d < minD) this.release(p);
      }
    }
  }

  /** @param {LegRef} leg */
  despawnLeg(leg) {
    for (const type of POWERUP_TYPES) {
      const pool = this.pools[type];
      for (let i = pool.count - 1; i >= 0; i--) {
        const p = pool.at(i);
        if (p.leg === leg) this.release(p);
      }
    }
  }

  clear() {
    for (const type of POWERUP_TYPES) {
      const pool = this.pools[type];
      while (pool.count > 0) this.release(pool.at(pool.count - 1));
    }
  }

  /** @param {number} time */
  update(time) {
    for (let n = 0; n < POWERUP_TYPES.length; n++) {
      const pool = this.pools[POWERUP_TYPES[n]];
      for (let i = 0; i < pool.count; i++) {
        const p = pool.at(i);
        p.y = p.trackY + Math.sin(time * 2.6 + p.phase) * 0.12;
        p.yaw = time * 2.2 + p.phase;
        pool.write(p);
        if (p.halo) {
          const pulse = 1 + Math.sin(time * 5 + p.phase) * 0.12;
          p.halo.sx = p.halo.sz = pulse;
          this.halos.write(p.halo);
        }
      }
      pool.flush();
    }
    this.halos.flush();
  }

  /**
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    for (const type of POWERUP_TYPES) this.pools[type].shift(dx, dz);
    this.halos.shift(dx, dz);
  }
}
