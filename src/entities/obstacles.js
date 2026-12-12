import { box, cone, cyl, ico, mergeParts } from '../core/geometry.js';
import { InstancePool, createInstancedMesh } from '../core/instancePool.js';
import { OBSTACLE_DEFS, OBSTACLE_IDS } from '../systems/obstacleDefs.js';
import { createTrackPlaced, placeOwner } from './boardwalk.js';

/** @typedef {import('../systems/obstacleDefs.js').ObstacleId} ObstacleId */
/** @typedef {import('../systems/obstacleDefs.js').ObstacleDef} ObstacleDef */
/** @typedef {import('./boardwalk.js').LegRef} LegRef */
/** @typedef {import('./boardwalk.js').TrackPlaced} TrackPlaced */
/** @typedef {import('./boardwalk.js').FlamePlaced} FlamePlaced */
/** @typedef {import('../core/geometry.js').Part} Part */

/**
 * @typedef {object} ObstacleItem
 * @property {number} index position in the active list
 * @property {ObstacleId} type
 * @property {ObstacleDef} def
 * @property {number} d centre along the track
 * @property {number} lane
 * @property {number} laneX
 * @property {boolean} hit already collided (ignored afterwards)
 * @property {LegRef | null} leg
 * @property {TrackPlaced | null} main
 * @property {TrackPlaced[]} crabs
 * @property {FlamePlaced[]} flames
 * @property {number} wx
 * @property {number} wz
 * @property {number} rx
 * @property {number} rz
 * @property {number} yaw
 */

const WHITE = 0xf7f4ec;
const SAND = 0xe9c98b;
const SAND_DARK = 0xd4ae6d;
const WOOD = 0x9a6a3c;
const WOOD_DARK = 0x6e4a2a;
const BAMBOO = 0xc79a55;
const LEAF = 0x2fa84f;
const LEAF_LIGHT = 0x46c766;

function loungerGeometry() {
  /** @type {Part[]} */
  const parts = [];
  for (const x of [-0.72, 0.62]) {
    for (const z of [-0.25, 0.25]) {
      parts.push({ geometry: box(0.06, 0.36, 0.06), color: WHITE, position: [x, 0.18, z] });
    }
  }
  for (let i = 0; i < 6; i++) {
    parts.push({
      geometry: box(0.23, 0.07, 0.62),
      color: i % 2 === 0 ? 0x2f8fde : WHITE,
      position: [-0.78 + i * 0.24 + 0.12, 0.39, 0],
    });
  }
  parts.push({
    geometry: box(0.55, 0.07, 0.62),
    color: 0x2f8fde,
    position: [0.66, 0.6, 0],
    rotation: [0, 0, 0.75],
  });
  parts.push({ geometry: box(0.62, 0.025, 0.5), color: 0xff5fa2, position: [-0.25, 0.435, 0] });
  parts.push({ geometry: box(0.14, 0.04, 0.06), color: 0x111111, position: [-0.45, 0.47, 0.1] });
  return mergeParts(parts);
}

function sandcastleGeometry() {
  /** @type {Part[]} */
  const parts = [
    { geometry: box(1.5, 0.3, 1.1), color: SAND, position: [0, 0.15, 0] },
    { geometry: box(0.62, 0.35, 0.56), color: SAND, position: [0, 0.47, 0] },
    { geometry: box(0.2, 0.08, 0.56), color: SAND_DARK, position: [-0.21, 0.68, 0] },
    { geometry: box(0.2, 0.08, 0.56), color: SAND_DARK, position: [0.21, 0.68, 0] },
    { geometry: box(0.016, 0.22, 0.016), color: WOOD_DARK, position: [0, 0.75, 0] },
    { geometry: box(0.13, 0.07, 0.012), color: 0xe8283c, position: [0.07, 0.82, 0] },
    { geometry: cyl(0.12, 0.09, 0.2, 8), color: 0x2f8fde, position: [0.58, 0.4, -0.38] },
    {
      geometry: box(0.05, 0.25, 0.02),
      color: 0xffd23f,
      position: [-0.62, 0.43, 0.42],
      rotation: [0, 0, 0.4],
    },
  ];
  for (const x of [-0.56, 0.56]) {
    for (const z of [-0.38, 0.38]) {
      parts.push({ geometry: cyl(0.15, 0.18, 0.4, 7), color: SAND, position: [x, 0.5, z] });
      parts.push({ geometry: cone(0.19, 0.18, 7), color: SAND_DARK, position: [x, 0.79, z] });
    }
  }
  return mergeParts(parts);
}

function crabTrailGeometry() {
  return mergeParts([
    { geometry: box(2.0, 0.02, 0.7), color: 0xd8b673, position: [0, 0.01, 0] },
    { geometry: ico(0.08, 0), color: 0xb9b2a5, position: [-0.7, 0.04, 0.2] },
    { geometry: ico(0.06, 0), color: 0xf2e6d0, position: [0.6, 0.03, -0.25] },
  ]);
}

function crabGeometry() {
  const RED = 0xf0552b;
  const RED_DARK = 0xc8411f;
  /** @type {Part[]} */
  const parts = [
    { geometry: ico(0.17, 0), color: RED, position: [0, 0.14, 0], scale: [1.45, 0.6, 1.0] },
    { geometry: box(0.02, 0.1, 0.02), color: RED_DARK, position: [-0.06, 0.24, -0.1] },
    { geometry: box(0.02, 0.1, 0.02), color: RED_DARK, position: [0.06, 0.24, -0.1] },
    { geometry: box(0.05, 0.05, 0.05), color: 0xffffff, position: [-0.06, 0.3, -0.1] },
    { geometry: box(0.05, 0.05, 0.05), color: 0xffffff, position: [0.06, 0.3, -0.1] },
    { geometry: box(0.025, 0.025, 0.02), color: 0x111111, position: [-0.06, 0.3, -0.128] },
    { geometry: box(0.025, 0.025, 0.02), color: 0x111111, position: [0.06, 0.3, -0.128] },
  ];
  for (const side of [-1, 1]) {
    parts.push({
      geometry: box(0.12, 0.05, 0.05),
      color: RED,
      position: [side * 0.24, 0.2, -0.12],
      rotation: [0, 0, side * 0.6],
    });
    parts.push({
      geometry: box(0.1, 0.09, 0.08),
      color: RED_DARK,
      position: [side * 0.3, 0.3, -0.16],
    });
    for (let i = 0; i < 3; i++) {
      parts.push({
        geometry: box(0.16, 0.025, 0.025),
        color: RED_DARK,
        position: [side * 0.27, 0.08, -0.04 + i * 0.08],
        rotation: [0, 0, side * -0.5],
      });
    }
  }
  return mergeParts(parts);
}

function limboGeometry() {
  /** @type {Part[]} */
  const parts = [];
  for (const side of [-1, 1]) {
    parts.push({ geometry: cyl(0.05, 0.065, 2.5, 6), color: BAMBOO, position: [side, 1.25, 0] });
    parts.push({ geometry: cyl(0.13, 0.08, 0.22, 7), color: WOOD_DARK, position: [side, 2.5, 0] });
    parts.push({ geometry: cyl(0.16, 0.2, 0.12, 8), color: WOOD_DARK, position: [side, 0.06, 0] });
  }
  for (let i = 0; i < 5; i++) {
    parts.push({
      geometry: box(0.4, 0.09, 0.09),
      color: i % 2 === 0 ? 0xe8283c : 0xffd23f,
      position: [-0.8 + i * 0.4, 1.06, 0],
    });
  }
  parts.push({ geometry: box(2.0, 0.025, 0.025), color: 0xeadbb0, position: [0, 2.42, 0] });
  const flags = [0xff5fa2, 0xffd23f, 0x2ec4b6, 0xff8c42, 0x8e7dff, 0xff5fa2, 0xffd23f];
  for (let i = 0; i < flags.length; i++) {
    parts.push({
      geometry: cone(0.11, 0.2, 3),
      color: flags[i],
      position: [-0.75 + i * 0.25, 2.31, 0],
      rotation: [Math.PI, 0, 0],
      scale: [1, 1, 0.25],
    });
  }
  return mergeParts(parts);
}

function netGeometry() {
  const NET = 0x2b2f3a;
  /** @type {Part[]} */
  const parts = [
    { geometry: cyl(0.045, 0.05, 2.6, 6), color: WHITE, position: [-1.05, 1.3, 0] },
    { geometry: cyl(0.045, 0.05, 2.6, 6), color: WHITE, position: [1.05, 1.3, 0] },
    { geometry: box(2.1, 0.08, 0.025), color: WHITE, position: [0, 2.46, 0] },
    { geometry: box(2.1, 0.03, 0.02), color: WHITE, position: [0, 1.05, 0] },
    { geometry: ico(0.11, 1), color: 0xffe066, position: [0.42, 1.62, -0.08] },
  ];
  for (let i = 0; i <= 10; i++) {
    parts.push({
      geometry: box(0.014, 1.4, 0.014),
      color: NET,
      position: [-0.95 + i * 0.19, 1.75, 0],
    });
  }
  for (let i = 1; i <= 6; i++) {
    parts.push({ geometry: box(2.05, 0.014, 0.014), color: NET, position: [0, 1.05 + i * 0.2, 0] });
  }
  return mergeParts(parts);
}

function palmGeometry() {
  const lean = Math.atan2(0.4, 2.1);
  /** @type {Part[]} */
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const k = (i + 0.5) / 5;
    const x = -1.05 + 2.1 * k;
    const y = 1.12 + 0.4 * k;
    parts.push({
      geometry: cyl(0.14, 0.15, 0.44, 7),
      color: i % 2 === 0 ? 0x8b5a2b : 0xa06a35,
      position: [x, y, 0],
      rotation: [0, 0, -(Math.PI / 2 - lean)],
    });
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    parts.push({
      geometry: box(0.95, 0.035, 0.28),
      color: i % 2 === 0 ? LEAF : LEAF_LIGHT,
      position: [1.0 + Math.cos(a) * 0.38, 1.72 + (i % 3) * 0.12, Math.sin(a) * 0.3],
      rotation: [Math.sin(a) * 0.5, -a, (i % 2 === 0 ? 0.5 : -0.3) + Math.cos(a) * 0.3],
    });
  }
  for (let i = 0; i < 3; i++) {
    parts.push({
      geometry: ico(0.09, 0),
      color: 0x6b4423,
      position: [0.95 + i * 0.08 - 0.08, 1.52, (i - 1) * 0.1],
    });
  }
  for (const x of [-0.75, 0.75]) {
    parts.push({
      geometry: box(0.06, 1.3, 0.06),
      color: WOOD,
      position: [x, 0.6, 0],
      rotation: [0, 0, 0.35],
    });
    parts.push({
      geometry: box(0.06, 1.3, 0.06),
      color: WOOD,
      position: [x, 0.6, 0],
      rotation: [0, 0, -0.35],
    });
  }
  return mergeParts(parts);
}

function tikiCartGeometry() {
  /** @type {Part[]} */
  const parts = [];
  for (const x of [-0.85, 0.85]) {
    for (const z of [-0.8, 0.8]) {
      parts.push({
        geometry: cyl(0.32, 0.32, 0.12, 10),
        color: WOOD_DARK,
        position: [x, 0.32, z],
        rotation: [0, 0, Math.PI / 2],
      });
    }
  }
  for (let i = 0; i < 8; i++) {
    parts.push({
      geometry: box(0.21, 0.9, 2.4),
      color: i % 2 === 0 ? BAMBOO : 0xb08647,
      position: [-0.74 + i * 0.212, 0.88, 0],
    });
  }
  parts.push({ geometry: box(1.86, 0.08, 2.5), color: WOOD_DARK, position: [0, 1.36, 0] });
  for (const x of [-0.8, 0.8]) {
    for (const z of [-1.1, 1.1]) {
      parts.push({ geometry: box(0.08, 1.0, 0.08), color: BAMBOO, position: [x, 1.88, z] });
    }
  }
  parts.push({
    geometry: cone(1.45, 0.6, 4),
    color: 0xd9b45a,
    position: [0, 2.62, 0],
    rotation: [0, Math.PI / 4, 0],
    scale: [0.92, 1, 1.25],
  });
  parts.push({ geometry: box(1.2, 0.3, 0.05), color: 0x2ec4b6, position: [0, 0.95, 1.23] });
  const bottles = [0x2fa84f, 0xe8283c, 0x8e7dff, 0xffd23f];
  for (let i = 0; i < bottles.length; i++) {
    parts.push({
      geometry: cyl(0.05, 0.06, 0.26, 6),
      color: bottles[i],
      position: [-0.45 + i * 0.3, 1.53, -0.6],
    });
  }
  parts.push({
    geometry: ico(0.13, 0),
    color: 0xf6c343,
    position: [0.4, 1.53, 0.5],
    scale: [1, 1.3, 1],
  });
  parts.push({ geometry: cone(0.1, 0.18, 5), color: LEAF, position: [0.4, 1.78, 0.5] });
  return mergeParts(parts);
}

function luggageGeometry() {
  /** @type {Part[]} */
  const parts = [
    { geometry: box(1.5, 0.55, 1.2), color: 0x274c77, position: [0, 0.29, 0] },
    { geometry: box(1.52, 0.07, 0.12), color: 0xd9d9d9, position: [0, 0.29, -0.3] },
    { geometry: box(1.52, 0.07, 0.12), color: 0xd9d9d9, position: [0, 0.29, 0.3] },
    {
      geometry: box(1.3, 0.5, 1.05),
      color: 0x9b2335,
      position: [0.02, 0.82, 0],
      rotation: [0, 0.12, 0],
    },
    {
      geometry: box(1.15, 0.45, 0.9),
      color: 0x2ec4b6,
      position: [-0.04, 1.29, 0],
      rotation: [0, -0.1, 0],
    },
    {
      geometry: box(0.85, 0.4, 0.65),
      color: 0xf6c343,
      position: [0.03, 1.71, 0],
      rotation: [0, 0.18, 0],
    },
    {
      geometry: box(0.5, 0.32, 0.13),
      color: 0x1d1d22,
      position: [0, 2.07, 0],
      rotation: [0, -0.2, 0],
    },
    {
      geometry: box(0.16, 0.05, 0.03),
      color: 0x6e4a2a,
      position: [0, 2.25, 0],
      rotation: [0, -0.2, 0],
    },
    { geometry: box(0.18, 0.12, 0.012), color: 0xff5fa2, position: [-0.3, 0.85, -0.53] },
    { geometry: box(0.15, 0.15, 0.012), color: 0xffffff, position: [0.35, 1.3, -0.46] },
    { geometry: box(0.3, 0.06, 0.06), color: 0x111111, position: [0, 0.6, -0.5] },
  ];
  return mergeParts(parts);
}

function surfRackGeometry() {
  /** @type {Part[]} */
  const parts = [];
  for (const z of [-0.75, 0.75]) {
    parts.push({
      geometry: box(0.08, 1.6, 0.08),
      color: WOOD,
      position: [-0.6, 0.78, z],
      rotation: [0, 0, 0.35],
    });
    parts.push({
      geometry: box(0.08, 1.6, 0.08),
      color: WOOD,
      position: [0.6, 0.78, z],
      rotation: [0, 0, -0.35],
    });
    parts.push({ geometry: box(1.8, 0.08, 0.08), color: WOOD, position: [0, 0.55, z] });
  }
  const boards = [0xff5f5f, 0xffd23f, 0x2ec4b6, 0xff8fd0, 0x5f9bff];
  for (let i = 0; i < boards.length; i++) {
    const x = -0.72 + i * 0.36;
    const z = i % 2 === 0 ? -0.22 : 0.22;
    const tilt = i % 2 === 0 ? 0.12 : -0.12;
    parts.push({
      geometry: box(0.34, 2.0, 0.07),
      color: boards[i],
      position: [x, 1.12, z],
      rotation: [tilt, 0, 0],
    });
    parts.push({
      geometry: box(0.06, 1.9, 0.075),
      color: WHITE,
      position: [x, 1.12, z],
      rotation: [tilt, 0, 0],
    });
    parts.push({
      geometry: cone(0.17, 0.28, 6),
      color: boards[i],
      position: [x, 2.25, z + tilt * -1.1],
      rotation: [tilt, 0, 0],
      scale: [1, 1, 0.22],
    });
  }
  return mergeParts(parts);
}

/** @type {Record<ObstacleId, () => import('three').BufferGeometry>} */
const BUILDERS = {
  lounger: loungerGeometry,
  sandcastle: sandcastleGeometry,
  crabs: crabTrailGeometry,
  limbo: limboGeometry,
  net: netGeometry,
  palm: palmGeometry,
  tikiCart: tikiCartGeometry,
  luggage: luggageGeometry,
  surfRack: surfRackGeometry,
};

const MAX_OBSTACLES = 160;

/**
 * Pooled obstacles: one `InstancedMesh` per type, animated crabs and limbo torch flames.
 */
export class Obstacles {
  /**
   * @param {import('three').Object3D} parent
   * @param {{ flat: import('three').Material }} materials
   * @param {import('./boardwalk.js').Flames} flames
   */
  constructor(parent, materials, flames) {
    this.flames = flames;
    /** @type {Record<ObstacleId, InstancePool<TrackPlaced>>} */
    this.pools = /** @type {Record<ObstacleId, InstancePool<TrackPlaced>>} */ ({});
    for (const id of OBSTACLE_IDS) {
      const mesh = createInstancedMesh(BUILDERS[id](), materials.flat, 24, {
        castShadow: id !== 'crabs',
        receiveShadow: true,
      });
      parent.add(mesh);
      this.pools[id] = new InstancePool(mesh, createTrackPlaced);
    }
    const crabMesh = createInstancedMesh(crabGeometry(), materials.flat, 72, { castShadow: true });
    parent.add(crabMesh);
    this.crabPool = new InstancePool(crabMesh, createTrackPlaced);

    /** @type {ObstacleItem[]} */
    this.free = [];
    for (let i = 0; i < MAX_OBSTACLES; i++) {
      this.free.push({
        index: -1,
        type: 'lounger',
        def: OBSTACLE_DEFS.lounger,
        d: 0,
        lane: 0,
        laneX: 0,
        hit: false,
        leg: null,
        main: null,
        crabs: [],
        flames: [],
        wx: 0,
        wz: 0,
        rx: 1,
        rz: 0,
        yaw: 0,
      });
    }
    /** @type {ObstacleItem[]} */
    this.active = [];
  }

  /**
   * @param {LegRef} leg
   * @param {ObstacleId} type
   * @param {number} d
   * @param {number} lane
   * @param {number} laneX
   */
  spawn(leg, type, d, lane, laneX) {
    const item = this.free.pop();
    if (!item) return null;
    const f = leg.frame;
    const def = OBSTACLE_DEFS[type];
    item.type = type;
    item.def = def;
    item.d = d;
    item.lane = lane;
    item.laneX = laneX;
    item.hit = false;
    item.leg = leg;
    item.wx = f.x(d, laneX);
    item.wz = f.z(d, laneX);
    item.rx = f.rx;
    item.rz = f.rz;
    item.yaw = f.yaw;
    const endD = d + def.depth / 2;
    item.main = placeOwner(this.pools[type], leg, endD, item.wx, 0, item.wz, item.yaw);
    item.crabs.length = 0;
    item.flames.length = 0;
    if (type === 'crabs') {
      for (let i = 0; i < 3; i++) {
        const crab = placeOwner(this.crabPool, leg, endD, item.wx, 0, item.wz, item.yaw + Math.PI);
        if (crab) item.crabs.push(crab);
      }
    } else if (type === 'limbo') {
      for (const side of [-1, 1]) {
        const flame = this.flames.spawn(
          leg,
          endD,
          f.x(d, laneX + side),
          2.6,
          f.z(d, laneX + side),
          0.9,
        );
        if (flame) item.flames.push(flame);
      }
    }
    item.index = this.active.length;
    this.active.push(item);
    return item;
  }

  /** @param {ObstacleItem} item */
  release(item) {
    if (item.main) this.pools[item.type].despawn(item.main);
    for (const crab of item.crabs) this.crabPool.despawn(crab);
    for (const flame of item.flames) this.flames.pool.despawn(flame);
    item.main = null;
    item.crabs.length = 0;
    item.flames.length = 0;
    item.leg = null;
    const last = /** @type {ObstacleItem} */ (this.active.pop());
    if (last !== item) {
      this.active[item.index] = last;
      last.index = item.index;
    }
    item.index = -1;
    this.free.push(item);
  }

  /** @param {number} minD */
  despawnBehind(minD) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const item = this.active[i];
      if (item.d + item.def.depth / 2 < minD) this.release(item);
    }
  }

  /** @param {LegRef} leg */
  despawnLeg(leg) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      if (this.active[i].leg === leg) this.release(this.active[i]);
    }
  }

  clear() {
    while (this.active.length > 0) this.release(this.active[this.active.length - 1]);
  }

  /** @param {number} time */
  update(time) {
    for (let i = 0; i < this.active.length; i++) {
      const item = this.active[i];
      for (let c = 0; c < item.crabs.length; c++) {
        const crab = item.crabs[c];
        const phase = item.d * 1.7 + c * 2.1;
        const lateral = (c - 1) * 0.6 + Math.sin(time * 2.4 + phase) * 0.28;
        crab.x = item.wx + item.rx * lateral;
        crab.z = item.wz + item.rz * lateral;
        crab.y = Math.abs(Math.sin(time * 9 + phase)) * 0.03;
        crab.yaw = item.yaw + Math.PI + Math.sin(time * 7 + phase) * 0.25;
        this.crabPool.write(crab);
      }
    }
    this.flush();
  }

  /**
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    for (const item of this.active) {
      item.wx -= dx;
      item.wz -= dz;
    }
    for (const id of OBSTACLE_IDS) this.pools[id].shift(dx, dz);
    this.crabPool.shift(dx, dz);
  }

  flush() {
    for (let i = 0; i < OBSTACLE_IDS.length; i++) this.pools[OBSTACLE_IDS[i]].flush();
    this.crabPool.flush();
  }
}
