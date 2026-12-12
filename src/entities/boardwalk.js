import { box, cone, cyl, mergeParts } from '../core/geometry.js';
import { InstancePool, createInstancedMesh, createPlaced } from '../core/instancePool.js';

export const DECK_HALF_WIDTH = 3.7;
export const JUNCTION_HALF = DECK_HALF_WIDTH;
export const SEGMENT_LENGTH = 6;

const PLANKS = [0xc99459, 0xb8834c, 0xd6a066];
const BEAM = 0x7a5232;
const PILE = 0x6b4a2f;
const ROPE = 0xeadbb0;
const PAINT = 0x58d5c9;
const RAIL = 0xf4efe6;
const SIGN_BOARD = 0x1f6f78;
const SIGN_EDGE = 0xf4efe6;
const ARROW = 0xffd23f;
const BAMBOO = 0xb88a4a;
const BAMBOO_DARK = 0x6e4c2a;
/** Junction signs are scaled up so the arrow reads from far down the boardwalk. */
const SIGN_SCALE = 1.45;

/** @typedef {{ frame: import('../systems/path.js').LegFrame }} LegRef */
/**
 * @typedef {import('../core/instancePool.js').Placed & {
 *   d: number,
 *   leg: LegRef | null,
 *   pool: InstancePool<TrackPlaced> | null,
 * }} TrackPlaced
 */
/** @typedef {TrackPlaced & { phase: number, size: number }} FlamePlaced */
/** @typedef {'L' | 'R' | 'T'} JunctionType */

/**
 * @typedef {object} JunctionItem
 * @property {number} d despawn distance (far edge of the junction)
 * @property {LegRef | null} leg
 * @property {TrackPlaced[]} parts
 * @property {FlamePlaced[]} flames
 * @property {boolean} active
 */

/** @returns {TrackPlaced} */
export function createTrackPlaced() {
  return { ...createPlaced(), d: 0, leg: null, pool: null };
}

/** @returns {FlamePlaced} */
function createFlamePlaced() {
  return { ...createTrackPlaced(), phase: 0, size: 1 };
}

/**
 * @template {TrackPlaced} T
 * @param {InstancePool<T>} pool
 * @param {LegRef | null} leg
 * @param {number} d
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} yaw
 * @param {number} [sx]
 * @param {number} [sy]
 * @param {number} [sz]
 * @returns {T | null}
 */
export function placeOwner(pool, leg, d, x, y, z, yaw, sx = 1, sy = 1, sz = 1) {
  const o = pool.spawn();
  if (!o) return null;
  o.pool = /** @type {InstancePool<TrackPlaced>} */ (/** @type {unknown} */ (pool));
  o.leg = leg;
  o.d = d;
  o.x = x;
  o.y = y;
  o.z = z;
  o.yaw = yaw;
  o.sx = sx;
  o.sy = sy;
  o.sz = sz;
  pool.write(o);
  return o;
}

/**
 * @template {TrackPlaced} T
 * @param {InstancePool<T>} pool
 * @param {number} minD
 */
export function despawnBehind(pool, minD) {
  for (let i = pool.count - 1; i >= 0; i--) {
    const o = pool.at(i);
    if (o.d < minD) pool.despawn(o);
  }
}

/**
 * @template {TrackPlaced} T
 * @param {InstancePool<T>} pool
 * @param {LegRef} leg
 */
export function despawnLeg(pool, leg) {
  for (let i = pool.count - 1; i >= 0; i--) {
    const o = pool.at(i);
    if (o.leg === leg) pool.despawn(o);
  }
}

function segmentGeometry() {
  const L = SEGMENT_LENGTH;
  const W = DECK_HALF_WIDTH * 2;
  /** @type {import('../core/geometry.js').Part[]} */
  const parts = [];
  const planks = 12;
  const pl = L / planks;
  for (let i = 0; i < planks; i++) {
    parts.push({
      geometry: box(W, 0.12, pl - 0.035),
      color: PLANKS[(i * 7) % 3],
      position: [0, -0.06, -L / 2 + pl * (i + 0.5)],
    });
  }
  for (const x of [-(W / 2 - 0.15), 0, W / 2 - 0.15]) {
    parts.push({ geometry: box(0.22, 0.24, L), color: BEAM, position: [x, -0.24, 0] });
    parts.push({
      geometry: cyl(0.13, 0.15, 2.2, 6),
      color: PILE,
      position: [x, -1.25, -L / 2 + 0.3],
    });
  }
  for (const side of [-1, 1]) {
    const x = side * (W / 2 - 0.12);
    parts.push({ geometry: box(0.14, 0.78, 0.14), color: PILE, position: [x, 0.33, -L / 2 + 0.3] });
    parts.push({ geometry: box(0.05, 0.05, L), color: ROPE, position: [x, 0.58, 0] });
  }
  return mergeParts(parts);
}

function junctionGeometry() {
  const W = DECK_HALF_WIDTH * 2;
  /** @type {import('../core/geometry.js').Part[]} */
  const parts = [];
  const planks = 14;
  const pw = W / planks;
  for (let i = 0; i < planks; i++) {
    parts.push({
      geometry: box(pw - 0.035, 0.12, W),
      color: PLANKS[(i * 5) % 3],
      position: [-W / 2 + pw * (i + 0.5), -0.06, 0],
    });
  }
  parts.push({ geometry: cyl(2.3, 2.3, 0.02, 20), color: PAINT, position: [0, 0.005, 0] });
  parts.push({ geometry: cyl(1.9, 1.9, 0.024, 20), color: PLANKS[0], position: [0, 0.006, 0] });
  for (const sx of [-1, 1]) {
    parts.push({
      geometry: box(0.22, 0.24, W),
      color: BEAM,
      position: [sx * (W / 2 - 0.15), -0.24, 0],
    });
    parts.push({
      geometry: box(W, 0.24, 0.22),
      color: BEAM,
      position: [0, -0.24, sx * (W / 2 - 0.15)],
    });
    for (const sz of [-1, 1]) {
      parts.push({
        geometry: cyl(0.15, 0.17, 2.2, 6),
        color: PILE,
        position: [sx * (W / 2 - 0.3), -1.25, sz * (W / 2 - 0.3)],
      });
    }
  }
  return mergeParts(parts);
}

function railGeometry() {
  const W = DECK_HALF_WIDTH * 2;
  /** @type {import('../core/geometry.js').Part[]} */
  const parts = [];
  for (let i = 0; i <= 4; i++) {
    parts.push({
      geometry: box(0.14, 1.0, 0.14),
      color: RAIL,
      position: [-W / 2 + 0.1 + (i * (W - 0.2)) / 4, 0.5, 0],
    });
  }
  parts.push({ geometry: box(W, 0.08, 0.08), color: RAIL, position: [0, 0.92, 0] });
  parts.push({ geometry: box(W, 0.07, 0.07), color: RAIL, position: [0, 0.5, 0] });
  return mergeParts(parts);
}

/** @param {'left' | 'right' | 'both'} arrows */
function signGeometry(arrows) {
  /** @type {import('../core/geometry.js').Part[]} */
  const parts = [
    { geometry: cyl(0.08, 0.09, 4.4, 6), color: PILE, position: [-1.25, 0.1, 0] },
    { geometry: cyl(0.08, 0.09, 4.4, 6), color: PILE, position: [1.25, 0.1, 0] },
    { geometry: box(3.2, 1.2, 0.1), color: SIGN_EDGE, position: [0, 2.0, 0] },
    { geometry: box(3.0, 1.0, 0.12), color: SIGN_BOARD, position: [0, 2.0, 0] },
  ];
  /**
   * @param {number} cx
   * @param {number} dir -1 = left, 1 = right
   * @param {number} size
   */
  const arrow = (cx, dir, size) => {
    parts.push({
      geometry: box(0.8 * size, 0.2 * size, 0.05),
      color: ARROW,
      position: [cx, 2.0, 0.08],
    });
    parts.push({
      geometry: cone(0.32 * size, 0.42 * size, 3),
      color: ARROW,
      position: [cx + dir * 0.5 * size, 2.0, 0.08],
      rotation: [0, 0, -dir * (Math.PI / 2)],
      scale: [1, 1, 0.2],
    });
  };
  if (arrows === 'left') arrow(0.15, -1, 1.2);
  else if (arrows === 'right') arrow(-0.15, 1, 1.2);
  else {
    arrow(-0.75, -1, 0.85);
    arrow(0.75, 1, 0.85);
  }
  return mergeParts(parts);
}

function torchGeometry() {
  return mergeParts([
    { geometry: cyl(0.05, 0.065, 2.3, 6), color: BAMBOO, position: [0, 1.15, 0] },
    { geometry: cyl(0.07, 0.07, 0.06, 6), color: BAMBOO_DARK, position: [0, 0.8, 0] },
    { geometry: cyl(0.07, 0.07, 0.06, 6), color: BAMBOO_DARK, position: [0, 1.6, 0] },
    { geometry: cyl(0.14, 0.08, 0.24, 7), color: BAMBOO_DARK, position: [0, 2.38, 0] },
  ]);
}

function flameGeometry() {
  return mergeParts([
    { geometry: cone(0.15, 0.45, 6), color: 0xff7a1a, position: [0, 0.2, 0] },
    { geometry: cone(0.09, 0.32, 6), color: 0xffd23f, position: [0, 0.16, 0] },
  ]);
}

/**
 * Flickering torch flames shared by junction torches and limbo-bar torches.
 */
export class Flames {
  /**
   * @param {import('three').Object3D} parent
   * @param {import('three').Material} material
   */
  constructor(parent, material) {
    const mesh = createInstancedMesh(flameGeometry(), material, 96);
    parent.add(mesh);
    /** @type {InstancePool<FlamePlaced>} */
    this.pool = new InstancePool(mesh, createFlamePlaced);
  }

  /**
   * @param {LegRef | null} leg
   * @param {number} d
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} size
   */
  spawn(leg, d, x, y, z, size = 1) {
    const f = placeOwner(this.pool, leg, d, x, y, z, 0, size, size, size);
    if (f) {
      f.phase = Math.random() * 10;
      f.size = size;
    }
    return f;
  }

  /** @param {number} time */
  update(time) {
    const pool = this.pool;
    for (let i = 0; i < pool.count; i++) {
      const f = pool.at(i);
      const p = f.phase;
      f.sy = f.size * (1 + Math.sin(time * 17 + p) * 0.22 + Math.sin(time * 29 + p * 2) * 0.1);
      f.sx = f.size * (1 + Math.sin(time * 23 + p) * 0.1);
      f.sz = f.sx;
      f.yaw = time * 2 + p;
      pool.write(f);
    }
    pool.flush();
  }
}

/**
 * Pooled boardwalk pieces: straight segments, junction platforms, railings, signs and torches.
 */
export class Boardwalk {
  /**
   * @param {import('three').Object3D} parent
   * @param {{ flat: import('three').Material }} materials
   * @param {Flames} flames
   */
  constructor(parent, materials, flames) {
    this.flames = flames;
    const make = (
      /** @type {import('three').BufferGeometry} */ geometry,
      /** @type {number} */ capacity,
      /** @type {{ castShadow?: boolean, receiveShadow?: boolean }} */ opts,
    ) => {
      const mesh = createInstancedMesh(geometry, materials.flat, capacity, opts);
      parent.add(mesh);
      return new InstancePool(mesh, createTrackPlaced);
    };
    this.segments = make(segmentGeometry(), 180, { receiveShadow: true });
    this.platforms = make(junctionGeometry(), 6, { receiveShadow: true });
    this.rails = make(railGeometry(), 16, { castShadow: true, receiveShadow: true });
    /** @type {Record<JunctionType, InstancePool<TrackPlaced>>} */
    this.signs = {
      L: make(signGeometry('left'), 4, { castShadow: true }),
      R: make(signGeometry('right'), 4, { castShadow: true }),
      T: make(signGeometry('both'), 4, { castShadow: true }),
    };
    this.torches = make(torchGeometry(), 64, { castShadow: true });
    /** @type {JunctionItem[]} */
    this.junctions = Array.from({ length: 6 }, () => ({
      d: 0,
      leg: null,
      parts: [],
      flames: [],
      active: false,
    }));
    this.allPools = [
      this.segments,
      this.platforms,
      this.rails,
      this.signs.L,
      this.signs.R,
      this.signs.T,
      this.torches,
    ];
  }

  /**
   * Places one straight segment covering [d0, d0 + length] on a leg.
   * @param {LegRef} leg
   * @param {number} d0
   * @param {number} length
   */
  spawnSegment(leg, d0, length) {
    const f = leg.frame;
    const dc = d0 + length / 2;
    placeOwner(
      this.segments,
      leg,
      d0 + length,
      f.x(dc, 0),
      0,
      f.z(dc, 0),
      f.yaw,
      1,
      1,
      length / SEGMENT_LENGTH,
    );
  }

  /**
   * Junction platform at `junctionD` with railings on closed edges, an arrow sign beyond the
   * dead end and torches on the corners and along the approach.
   * @param {LegRef} leg
   * @param {number} junctionD
   * @param {JunctionType} type
   */
  spawnJunction(leg, junctionD, type) {
    const item = this.junctions.find((j) => !j.active);
    if (!item) return;
    item.active = true;
    item.leg = leg;
    item.d = junctionD + JUNCTION_HALF + 4;
    item.parts.length = 0;
    item.flames.length = 0;
    const f = leg.frame;
    const yaw = f.yaw;
    const H = JUNCTION_HALF;
    /** @param {TrackPlaced | null} o */
    const keep = (o) => {
      if (o) item.parts.push(o);
    };
    keep(placeOwner(this.platforms, leg, item.d, f.x(junctionD, 0), 0, f.z(junctionD, 0), yaw));
    // The dead end stays open: missing the turn runs Gary off the boardwalk into the sea.
    if (type === 'R') {
      keep(
        placeOwner(
          this.rails,
          leg,
          item.d,
          f.x(junctionD, -H + 0.1),
          0,
          f.z(junctionD, -H + 0.1),
          yaw + Math.PI / 2,
        ),
      );
    }
    if (type === 'L') {
      keep(
        placeOwner(
          this.rails,
          leg,
          item.d,
          f.x(junctionD, H - 0.1),
          0,
          f.z(junctionD, H - 0.1),
          yaw + Math.PI / 2,
        ),
      );
    }
    const signD = junctionD + H + 1.8;
    keep(
      placeOwner(
        this.signs[type],
        leg,
        item.d,
        f.x(signD, 0),
        0,
        f.z(signD, 0),
        yaw,
        SIGN_SCALE,
        SIGN_SCALE,
        SIGN_SCALE,
      ),
    );

    /** @type {[number, number][]} */
    const torchSpots = [
      [junctionD - H + 0.3, -H + 0.3],
      [junctionD - H + 0.3, H - 0.3],
      [junctionD + H - 0.3, -H + 0.3],
      [junctionD + H - 0.3, H - 0.3],
      [junctionD - 34, -H + 0.12],
      [junctionD - 34, H - 0.12],
      [junctionD - 18, -H + 0.12],
      [junctionD - 18, H - 0.12],
    ];
    for (const [d, lateral] of torchSpots) {
      const x = f.x(d, lateral);
      const z = f.z(d, lateral);
      keep(placeOwner(this.torches, leg, item.d, x, 0, z, yaw));
      const flame = this.flames.spawn(leg, item.d, x, 2.48, z, 1);
      if (flame) item.flames.push(flame);
    }
  }

  /** @param {JunctionItem} item */
  releaseJunction(item) {
    for (const o of item.parts) o.pool?.despawn(o);
    for (const fl of item.flames) this.flames.pool.despawn(fl);
    item.parts.length = 0;
    item.flames.length = 0;
    item.active = false;
    item.leg = null;
  }

  /** @param {number} minD */
  despawnBehind(minD) {
    despawnBehind(this.segments, minD);
    for (let i = 0; i < this.junctions.length; i++) {
      const j = this.junctions[i];
      if (j.active && j.d < minD) this.releaseJunction(j);
    }
  }

  /** @param {LegRef} leg */
  despawnLeg(leg) {
    despawnLeg(this.segments, leg);
    for (const j of this.junctions) if (j.active && j.leg === leg) this.releaseJunction(j);
  }

  clear() {
    for (const j of this.junctions) if (j.active) this.releaseJunction(j);
    this.segments.clear();
  }

  /**
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    for (const pool of this.allPools) pool.shift(dx, dz);
  }

  flush() {
    for (let i = 0; i < this.allPools.length; i++) this.allPools[i].flush();
  }
}
