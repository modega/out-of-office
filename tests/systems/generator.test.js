import { describe, expect, it } from 'vitest';
import { createTuning } from '../../src/core/tuning.js';
import { createBox, obstacleBox, sphereTouchesBox } from '../../src/systems/collision.js';
import {
  CLEAR_AFTER_JUNCTION,
  CLEAR_BEFORE_JUNCTION,
  COIN_RADIUS,
  COIN_Y,
  FIRST_JUNCTION_D,
  JUNCTION_MAX_INTERVAL,
  JUNCTION_MIN_INTERVAL,
  MIN_ACTION_GAP_TIME,
  PICKUP_ALONG_MARGIN,
  PICKUP_CLEAR_AFTER_JUNCTION,
  PICKUP_CLEAR_BEFORE_JUNCTION,
  POWERUP_MAX_INTERVAL,
  POWERUP_MIN_INTERVAL,
  POWERUP_RADIUS,
  createGenerator,
  junctionAllows,
  pickupClearOf,
} from '../../src/systems/generator.js';
import { OBSTACLE_DEFS } from '../../src/systems/obstacleDefs.js';
import { LANE_COUNT, laneOffset } from '../../src/systems/player.js';
import { baseSpeedAt } from '../../src/systems/speed.js';

/** @typedef {import('../../src/systems/generator.js').Leg} Leg */
/** @typedef {import('../../src/systems/obstacleDefs.js').ObstacleDef} ObstacleDef */

const t = createTuning();
const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);
const LEG_COUNT = 16;

/** @type {Map<number, Leg[]>} */
const cache = new Map();
/** @param {number} seed */
function legsFor(seed) {
  let legs = cache.get(seed);
  if (!legs) {
    const gen = createGenerator(seed, t);
    legs = Array.from({ length: LEG_COUNT }, () => gen.nextLeg());
    cache.set(seed, legs);
  }
  return legs;
}

/**
 * Can this obstacle be passed with its action at speed v (no lane change)?
 * @param {ObstacleDef} def
 * @param {number} v
 */
function passableByAction(def, v) {
  const span = def.depth + t.playerDepth;
  if (def.action === 'jump') {
    if (def.y1 >= t.jumpApex) return false;
    const airborneAbove = t.jumpAirTime * Math.sqrt(1 - def.y1 / t.jumpApex);
    return v * airborneAbove >= span;
  }
  if (def.action === 'slide') return t.slideHeight < def.y0 && v * t.slideDuration >= span;
  return false;
}

describe('obstacle definitions', () => {
  it('match their action: lane blockers cannot be jumped or slid under', () => {
    for (const def of Object.values(OBSTACLE_DEFS)) {
      if (def.action === 'lane') {
        expect(def.y1).toBeGreaterThan(t.jumpApex + 0.3);
        expect(def.y0).toBeLessThan(t.slideHeight);
      }
      if (def.action === 'jump') expect(def.y0).toBeLessThan(t.slideHeight);
      if (def.action === 'slide') expect(def.y1).toBeGreaterThan(t.jumpApex);
    }
  });
});

describe('generator guarantees (§6)', () => {
  it('reproduces the same run for the same seed and differs between seeds', () => {
    const a = createGenerator(123, t);
    const b = createGenerator(123, t);
    const c = createGenerator(124, t);
    const legsA = Array.from({ length: 6 }, () => a.nextLeg());
    const legsB = Array.from({ length: 6 }, () => b.nextLeg());
    const legsC = Array.from({ length: 6 }, () => c.nextLeg());
    expect(legsB).toEqual(legsA);
    expect(legsC).not.toEqual(legsA);
  });

  it('leaves at least one way through every obstacle row', () => {
    /** @type {string[]} */
    const violations = [];
    let rows = 0;
    for (const seed of SEEDS) {
      for (const leg of legsFor(seed)) {
        for (const row of leg.rows) {
          rows++;
          const v = baseSpeedAt(row.d, t);
          const ways = [0, 1, 2].filter((lane) => {
            const o = row.obstacles.find((ob) => ob.lane === lane);
            return !o || passableByAction(OBSTACLE_DEFS[o.type], v);
          });
          const lanes = new Set(row.obstacles.map((o) => o.lane));
          if (ways.length === 0 || lanes.size !== row.obstacles.length) {
            violations.push(`seed ${seed} row at ${row.d.toFixed(1)}`);
          }
        }
      }
    }
    expect(rows).toBeGreaterThan(1000);
    expect(violations).toEqual([]);
  });

  it('keeps consecutive required actions at least speed × 0.7 s apart', () => {
    /** @type {string[]} */
    const violations = [];
    for (const seed of SEEDS) {
      const rows = legsFor(seed).flatMap((leg) => leg.rows);
      for (let i = 1; i < rows.length; i++) {
        const gap = rows[i].d - rows[i - 1].endD;
        const needed = MIN_ACTION_GAP_TIME * baseSpeedAt(rows[i].d, t);
        if (gap < needed - 1e-9) violations.push(`seed ${seed} row ${i}: ${gap} < ${needed}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('keeps obstacles out of 40 m before and 20 m after every junction centre', () => {
    /** @type {string[]} */
    const violations = [];
    for (const seed of SEEDS) {
      const legs = legsFor(seed);
      const junctions = legs.map((leg) => leg.junctionD);
      for (const o of legs.flatMap((leg) => leg.obstacles)) {
        const half = OBSTACLE_DEFS[o.type].depth / 2;
        for (const j of junctions) {
          const clear =
            o.d + half <= j - CLEAR_BEFORE_JUNCTION || o.d - half >= j + CLEAR_AFTER_JUNCTION;
          if (!clear) violations.push(`seed ${seed} obstacle at ${o.d} near ${j}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('never overlaps coins or power-ups with obstacles and keeps them reachable', () => {
    expect(COIN_Y).toBeLessThan(t.slideHeight);
    const box = createBox();
    /** @type {string[]} */
    const violations = [];
    let checked = 0;
    for (const seed of SEEDS) {
      const legs = legsFor(seed);
      const junctions = legs.map((leg) => leg.junctionD);
      for (const leg of legs) {
        const nearby = [leg.index - 1, leg.index, leg.index + 1]
          .filter((i) => i >= 0 && i < legs.length)
          .flatMap((i) => legs[i].obstacles);
        const pickups = [
          ...leg.coins.map((c) => ({ ...c, radius: COIN_RADIUS, margin: PICKUP_ALONG_MARGIN })),
          ...leg.powerups.map((p) => ({ ...p, radius: POWERUP_RADIUS, margin: 2 })),
        ];
        for (const p of pickups) {
          checked++;
          const where = `seed ${seed} pickup at ${p.d.toFixed(2)} lane ${p.lane}`;
          if (!Number.isInteger(p.lane) || p.lane < 0 || p.lane >= LANE_COUNT) {
            violations.push(`${where}: bad lane`);
          }
          if (p.y < COIN_Y - 1e-9 || p.y > COIN_Y + t.jumpApex + 1e-9) {
            violations.push(`${where}: unreachable height ${p.y}`);
          }
          if (p.d < leg.startD || p.d > leg.junctionD) violations.push(`${where}: outside its leg`);
          for (const j of junctions) {
            if (p.d > j - PICKUP_CLEAR_BEFORE_JUNCTION && p.d < j + PICKUP_CLEAR_AFTER_JUNCTION) {
              violations.push(`${where}: inside the junction corner ${j}`);
            }
          }
          const x = laneOffset(p.lane, t.laneWidth);
          for (const o of nearby) {
            obstacleBox(OBSTACLE_DEFS[o.type], o.d, laneOffset(o.lane, t.laneWidth), box);
            if (sphereTouchesBox(x, p.y, p.d, p.radius, box)) violations.push(`${where}: overlaps`);
            if (!pickupClearOf(p.d, p.lane, p.y, p.radius, p.margin, o, t)) {
              violations.push(`${where}: blocked by ${o.type} at ${o.d}`);
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(10000);
    expect(violations).toEqual([]);
  });

  it('spawns a power-up every 250–400 m', () => {
    /** @type {string[]} */
    const violations = [];
    for (const seed of SEEDS) {
      const ds = legsFor(seed).flatMap((leg) => leg.powerups.map((p) => p.d));
      if (ds.length < 8) violations.push(`seed ${seed}: only ${ds.length} power-ups`);
      let previous = 0;
      for (const d of ds) {
        const gap = d - previous;
        if (gap < POWERUP_MIN_INTERVAL || gap > POWERUP_MAX_INTERVAL) {
          violations.push(`seed ${seed}: gap ${gap.toFixed(1)} before ${d.toFixed(1)}`);
        }
        previous = d;
      }
    }
    expect(violations).toEqual([]);
  });

  it('places the first junction near 300 m and later ones 250–500 m apart, closer at speed', () => {
    let early = 0;
    let late = 0;
    for (const seed of SEEDS) {
      const legs = legsFor(seed);
      expect(Math.abs(legs[0].junctionD - FIRST_JUNCTION_D)).toBeLessThanOrEqual(15);
      for (let i = 1; i < legs.length; i++) {
        const interval = legs[i].junctionD - legs[i].startD;
        expect(legs[i].startD).toBe(legs[i - 1].junctionD);
        expect(interval).toBeGreaterThanOrEqual(JUNCTION_MIN_INTERVAL);
        expect(interval).toBeLessThanOrEqual(JUNCTION_MAX_INTERVAL);
      }
      early += legs[1].junctionD - legs[1].startD;
      late += legs[LEG_COUNT - 1].junctionD - legs[LEG_COUNT - 1].startD;
    }
    expect(late).toBeLessThan(early * 0.8);
  });

  it('ramps difficulty with distance: denser obstacles, more multi-lane rows and combos', () => {
    const early = { rows: 0, multi: 0, combos: 0, obstacles: 0, seconds: 0 };
    const late = { rows: 0, multi: 0, combos: 0, obstacles: 0, seconds: 0 };
    const EARLY = [100, 1300];
    const LATE = [3500, 4700];
    for (const seed of SEEDS) {
      for (const row of legsFor(seed).flatMap((leg) => leg.rows)) {
        const bucket =
          row.d >= EARLY[0] && row.d < EARLY[1]
            ? early
            : row.d >= LATE[0] && row.d < LATE[1]
              ? late
              : null;
        if (!bucket) continue;
        bucket.rows++;
        bucket.obstacles += row.obstacles.length;
        if (row.obstacles.length > 1) bucket.multi++;
        if (row.combo) bucket.combos++;
      }
    }
    const perMetre = (/** @type {typeof early} */ b, /** @type {number[]} */ range) =>
      b.obstacles / (range[1] - range[0]);
    expect(perMetre(late, LATE)).toBeGreaterThan(perMetre(early, EARLY) * 1.3);
    expect(late.multi / late.rows).toBeGreaterThan((early.multi / early.rows) * 1.5);
    expect(late.combos).toBeGreaterThan(early.combos * 2);
    // Obstacle rows per second of running roughly double as the speed ramps up.
    const avgSpeed = (/** @type {number[]} */ range) =>
      (baseSpeedAt(range[0], t) + baseSpeedAt(range[1], t)) / 2;
    const rowsPerSecond = (/** @type {typeof early} */ b, /** @type {number[]} */ range) =>
      (b.rows / (range[1] - range[0])) * avgSpeed(range);
    expect(rowsPerSecond(late, LATE)).toBeGreaterThan(rowsPerSecond(early, EARLY) * 1.6);
  });

  it('maps junction types to allowed turns and honours a forced junction', () => {
    expect(junctionAllows('L', 'left')).toBe(true);
    expect(junctionAllows('L', 'right')).toBe(false);
    expect(junctionAllows('R', 'right')).toBe(true);
    expect(junctionAllows('R', 'left')).toBe(false);
    expect(junctionAllows('T', 'left') && junctionAllows('T', 'right')).toBe(true);
    const gen = createGenerator(5, t);
    gen.nextLeg();
    gen.forceNextJunction('T');
    expect(gen.nextLeg().junction).toBe('T');
    gen.forceNextJunction('L');
    expect(gen.nextLeg().junction).toBe('L');
  });
});
