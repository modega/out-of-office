import {
  box,
  cone,
  cyl,
  dodeca,
  ico,
  mergeColoured,
  mergeParts,
  paintVertices,
} from '../core/geometry.js';
import { InstancePool, createInstancedMesh } from '../core/instancePool.js';
import {
  DECK_HALF_WIDTH,
  createTrackPlaced,
  despawnBehind,
  despawnLeg,
  placeOwner,
} from './boardwalk.js';

/** @typedef {import('./boardwalk.js').LegRef} LegRef */
/** @typedef {import('./boardwalk.js').TrackPlaced} TrackPlaced */
/** @typedef {import('../systems/rng.js').Rng} Rng */
/** @typedef {'island' | 'palm' | 'umbrella' | 'hut' | 'flamingo' | 'rock'} DecoKind */
/**
 * @typedef {object} DecoRecord
 * @property {DecoKind} kind
 * @property {number} d
 * @property {number} lateral
 * @property {number} y
 * @property {number} yaw
 * @property {number} scale
 */

/** Top of a sand island (just above the water line). */
const ISLAND_TOP = -0.3;
/** Feet height of flamingos wading in the shallows. */
const WADING_Y = -0.85;
const JUNCTION_KEEPOUT = 16;

function palmGeometry() {
  /** @type {import('../core/geometry.js').Part[]} */
  const parts = [];
  const segments = 7;
  let x = 0;
  for (let i = 0; i < segments; i++) {
    const y = 0.35 + i * 0.7;
    x = 0.012 * i * i;
    parts.push({
      geometry: cyl(0.16 - i * 0.012, 0.19 - i * 0.012, 0.72, 7),
      color: i % 2 === 0 ? 0x8b5a2b : 0xa36d37,
      position: [x, y, 0],
      rotation: [0, 0, -0.05 - i * 0.012],
    });
  }
  const topX = x + 0.05;
  const topY = 0.35 + segments * 0.7 - 0.25;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    parts.push({
      geometry: box(2.2, 0.05, 0.42),
      color: i % 2 === 0 ? 0x2fa84f : 0x47c463,
      position: [topX + Math.cos(a) * 0.95, topY - 0.25, Math.sin(a) * 0.95],
      rotation: [0, -a, -0.45],
    });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    parts.push({
      geometry: ico(0.13, 0),
      color: 0x5b3a1e,
      position: [topX + Math.cos(a) * 0.18, topY - 0.15, Math.sin(a) * 0.18],
    });
  }
  return mergeParts(parts);
}

function umbrellaGeometry() {
  const canopy = paintVertices(cone(1.35, 0.5, 10), (px, _py, pz) => {
    const sector = Math.floor(((Math.atan2(pz, px) + Math.PI) / (Math.PI * 2)) * 10);
    return sector % 2 === 0 ? 0xff4f6d : 0xffffff;
  });
  const pole = mergeParts([
    { geometry: cyl(0.035, 0.035, 2.3, 6), color: 0xf4efe6, position: [0, 1.15, 0] },
    { geometry: ico(0.06, 0), color: 0xffd23f, position: [0, 2.6, 0] },
    { geometry: box(0.9, 0.05, 0.5), color: 0x2f8fde, position: [0.6, 0.06, 0.6] },
  ]);
  return mergeColoured([{ geometry: pole }, { geometry: canopy, position: [0, 2.3, 0] }]);
}

function hutGeometry() {
  /** @type {import('../core/geometry.js').Part[]} */
  const parts = [{ geometry: box(2.6, 0.15, 2.6), color: 0x9a6a3c, position: [0, 0.35, 0] }];
  for (const x of [-1.15, 1.15]) {
    for (const z of [-1.15, 1.15]) {
      parts.push({ geometry: cyl(0.08, 0.1, 2.6, 6), color: 0x7a5232, position: [x, 1.3, z] });
    }
  }
  for (let i = 0; i < 6; i++) {
    parts.push({
      geometry: box(0.36, 1.0, 0.08),
      color: i % 2 === 0 ? 0xc79a55 : 0xb08647,
      position: [-0.95 + i * 0.38, 0.95, 1.18],
    });
  }
  parts.push({ geometry: cone(2.3, 1.5, 6), color: 0xd9b45a, position: [0, 3.25, 0] });
  parts.push({ geometry: cone(2.45, 0.25, 6), color: 0xc49a45, position: [0, 2.55, 0] });
  return mergeParts(parts);
}

function flamingoGeometry() {
  const PINK = 0xff7eb6;
  const PINK_DARK = 0xf05a9a;
  return mergeParts([
    { geometry: ico(0.24, 0), color: PINK, position: [0, 1.0, 0], scale: [0.9, 0.75, 1.45] },
    {
      geometry: box(0.06, 0.08, 0.36),
      color: PINK_DARK,
      position: [-0.17, 1.03, 0.05],
      rotation: [0.2, 0, 0.2],
    },
    {
      geometry: box(0.06, 0.08, 0.36),
      color: PINK_DARK,
      position: [0.17, 1.03, 0.05],
      rotation: [0.2, 0, -0.2],
    },
    {
      geometry: box(0.06, 0.4, 0.06),
      color: PINK,
      position: [0, 1.32, -0.28],
      rotation: [0.35, 0, 0],
    },
    {
      geometry: box(0.06, 0.32, 0.06),
      color: PINK,
      position: [0, 1.62, -0.3],
      rotation: [-0.3, 0, 0],
    },
    { geometry: box(0.1, 0.1, 0.13), color: PINK, position: [0, 1.8, -0.3] },
    {
      geometry: box(0.05, 0.05, 0.13),
      color: 0xf6f0e8,
      position: [0, 1.78, -0.42],
      rotation: [0.5, 0, 0],
    },
    { geometry: box(0.05, 0.05, 0.05), color: 0x1d1d22, position: [0, 1.74, -0.48] },
    { geometry: box(0.03, 0.85, 0.03), color: 0xf08aa8, position: [0.03, 0.43, 0.02] },
    {
      geometry: box(0.03, 0.35, 0.03),
      color: 0xf08aa8,
      position: [-0.05, 0.72, 0.1],
      rotation: [1.2, 0, 0],
    },
  ]);
}

function rockGeometry() {
  return paintVertices(dodeca(0.8, 0), (x, y, z) =>
    Math.sin(x * 7.1 + y * 3.3 + z * 5.7) > 0 ? 0x8c8577 : 0x9e978a,
  );
}

function islandGeometry() {
  return mergeParts([
    { geometry: cyl(1.0, 1.18, 0.6, 14), color: 0xeed49c, position: [0, -0.3, 0] },
    { geometry: cyl(0.82, 0.92, 0.12, 14), color: 0xf6e2b3, position: [0, 0.03, 0] },
    { geometry: cone(0.12, 0.3, 4), color: 0x58b947, position: [0.3, 0.2, 0.2] },
    { geometry: cone(0.1, 0.25, 4), color: 0x47a63a, position: [-0.35, 0.18, -0.15] },
  ]);
}

/** @type {Record<DecoKind, { build: () => import('three').BufferGeometry, capacity: number, cast: boolean }>} */
const KINDS = {
  island: { build: islandGeometry, capacity: 110, cast: false },
  palm: { build: palmGeometry, capacity: 200, cast: true },
  umbrella: { build: umbrellaGeometry, capacity: 60, cast: true },
  hut: { build: hutGeometry, capacity: 30, cast: true },
  flamingo: { build: flamingoGeometry, capacity: 110, cast: true },
  rock: { build: rockGeometry, capacity: 130, cast: true },
};
/** @type {readonly DecoKind[]} */
const KIND_LIST = /** @type {DecoKind[]} */ (Object.keys(KINDS));

/**
 * Instanced scenery placed beside each leg; recycled with the track segments.
 */
export class Decorations {
  /**
   * @param {import('three').Object3D} parent
   * @param {{ flat: import('three').Material }} materials
   */
  constructor(parent, materials) {
    /** @type {Record<DecoKind, InstancePool<TrackPlaced>>} */
    this.pools = /** @type {Record<DecoKind, InstancePool<TrackPlaced>>} */ ({});
    for (const kind of KIND_LIST) {
      const spec = KINDS[kind];
      const mesh = createInstancedMesh(spec.build(), materials.flat, spec.capacity, {
        castShadow: spec.cast,
        receiveShadow: true,
      });
      parent.add(mesh);
      this.pools[kind] = new InstancePool(mesh, createTrackPlaced);
    }
  }

  /**
   * Plans scenery for one leg (seeded, so a seed always produces the same island).
   * @param {number} startD
   * @param {number} junctionD
   * @param {boolean} first
   * @param {Rng} rng
   * @returns {DecoRecord[]}
   */
  planLeg(startD, junctionD, first, rng) {
    /** @type {DecoRecord[]} */
    const out = [];
    const begin = first ? -70 : startD + JUNCTION_KEEPOUT;
    const end = junctionD - JUNCTION_KEEPOUT;
    /**
     * @param {DecoKind} kind
     * @param {number} d
     * @param {number} lateral
     * @param {number} y
     * @param {number} scale
     */
    const add = (kind, d, lateral, y, scale) => {
      if (d < begin || d > end) return;
      out.push({ kind, d, lateral, y, yaw: rng.range(0, Math.PI * 2), scale });
    };
    for (const side of [-1, 1]) {
      let d = begin + rng.range(0, 12);
      while (d < end) {
        const r = rng.next();
        if (r < 0.55) {
          const radius = rng.range(3.5, 7.5);
          const lateral = side * (DECK_HALF_WIDTH + 2.6 + radius + rng.range(0, 10));
          add('island', d, lateral, ISLAND_TOP, radius);
          const palms = rng.int(1, 3);
          for (let i = 0; i < palms; i++) {
            add(
              'palm',
              d + rng.range(-0.45, 0.45) * radius,
              lateral + rng.range(-0.45, 0.45) * radius,
              ISLAND_TOP,
              rng.range(0.8, 1.25),
            );
          }
          if (rng.chance(0.45)) {
            add(
              'umbrella',
              d + rng.range(-0.3, 0.3) * radius,
              lateral - side * radius * 0.45,
              ISLAND_TOP,
              rng.range(0.9, 1.1),
            );
          }
          if (radius > 5.5 && rng.chance(0.4))
            add('hut', d, lateral + side * radius * 0.25, ISLAND_TOP, 1);
          if (rng.chance(0.5)) {
            const n = rng.int(1, 3);
            for (let i = 0; i < n; i++) {
              add(
                'flamingo',
                d + rng.range(-radius, radius),
                lateral - side * (radius + rng.range(0.8, 2)),
                WADING_Y,
                rng.range(0.9, 1.1),
              );
            }
          }
          if (rng.chance(0.45))
            add(
              'rock',
              d + radius * rng.range(0.6, 1.1),
              lateral + side * radius * 0.7,
              -0.9,
              rng.range(0.6, 1.3),
            );
          d += radius * 2 + rng.range(6, 18);
        } else if (r < 0.8) {
          const kind = rng.chance(0.5) ? 'flamingo' : 'rock';
          const lateral = side * (DECK_HALF_WIDTH + rng.range(2.2, 6));
          add(kind, d, lateral, kind === 'flamingo' ? WADING_Y : -0.95, rng.range(0.6, 1.1));
          d += rng.range(8, 16);
        } else {
          d += rng.range(8, 18);
        }
      }
    }
    out.sort((a, b) => a.d - b.d);
    return out;
  }

  /**
   * @param {LegRef} leg
   * @param {DecoRecord} rec
   */
  spawn(leg, rec) {
    const f = leg.frame;
    const isIsland = rec.kind === 'island';
    placeOwner(
      this.pools[rec.kind],
      leg,
      rec.d + (isIsland ? rec.scale : 3),
      f.x(rec.d, rec.lateral),
      rec.y,
      f.z(rec.d, rec.lateral),
      rec.yaw,
      rec.scale,
      isIsland ? 1 : rec.scale,
      rec.scale,
    );
  }

  /** @param {number} minD */
  despawnBehind(minD) {
    for (let i = 0; i < KIND_LIST.length; i++) despawnBehind(this.pools[KIND_LIST[i]], minD);
  }

  /** @param {LegRef} leg */
  despawnLeg(leg) {
    for (const kind of KIND_LIST) despawnLeg(this.pools[kind], leg);
  }

  clear() {
    for (const kind of KIND_LIST) this.pools[kind].clear();
  }

  /**
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    for (const kind of KIND_LIST) this.pools[kind].shift(dx, dz);
  }

  flush() {
    for (let i = 0; i < KIND_LIST.length; i++) this.pools[KIND_LIST[i]].flush();
  }
}
