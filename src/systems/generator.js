/**
 * Seeded procedural generator (§5, §6). Pure: does not import three.js.
 *
 * The run is a chain of straight legs; each leg ends at a junction centre where Gary must turn
 * (all turns are 90°, the track never curves). Content is placed in track space: `d` is the
 * distance along the path, `lane` the lane index, `y` the height above the deck. Because the
 * turn happens at the junction centre, `d` is continuous across legs, so the same leg data is
 * valid for either branch of a T-split.
 */
import { createRng } from './rng.js';
import { baseSpeedAt, difficultyAt, speedRamp01 } from './speed.js';
import { OBSTACLE_DEFS, OBSTACLES_BY_ACTION } from './obstacleDefs.js';
import { LANE_COUNT, laneOffset } from './player.js';

/** @typedef {import('../core/tuning.js').Tuning} Tuning */
/** @typedef {import('./obstacleDefs.js').ObstacleId} ObstacleId */
/** @typedef {import('./obstacleDefs.js').ObstacleAction} ObstacleAction */
/** @typedef {import('./powerups.js').PowerupType} PowerupType */
/** @typedef {'L' | 'R' | 'T'} JunctionType */

/** @typedef {{ type: ObstacleId, d: number, lane: number }} ObstacleSpawn d is the obstacle centre. */
/**
 * @typedef {object} ObstacleRow
 * @property {number} d leading edge
 * @property {number} endD trailing edge
 * @property {ObstacleSpawn[]} obstacles
 * @property {boolean} combo
 */
/** @typedef {{ d: number, lane: number, y: number }} CoinSpawn */
/** @typedef {{ type: PowerupType, d: number, lane: number, y: number }} PowerupSpawn */
/**
 * @typedef {object} Leg
 * @property {number} index
 * @property {number} startD where the leg starts (the previous junction centre, or 0)
 * @property {number} junctionD junction centre that ends the leg
 * @property {JunctionType} junction
 * @property {ObstacleRow[]} rows
 * @property {ObstacleSpawn[]} obstacles
 * @property {CoinSpawn[]} coins
 * @property {PowerupSpawn[]} powerups
 */

/** @type {readonly JunctionType[]} */
export const JUNCTION_TYPES = ['L', 'R', 'T'];
export const FIRST_JUNCTION_D = 300;
export const JUNCTION_MIN_INTERVAL = 250;
export const JUNCTION_MAX_INTERVAL = 500;
export const CLEAR_BEFORE_JUNCTION = 40;
export const CLEAR_AFTER_JUNCTION = 20;
export const START_CLEAR = 50;
export const PICKUP_CLEAR_BEFORE_JUNCTION = 12;
export const PICKUP_CLEAR_AFTER_JUNCTION = 14;
export const MIN_ACTION_GAP_TIME = 0.7;
export const POWERUP_MIN_INTERVAL = 250;
export const POWERUP_MAX_INTERVAL = 400;
export const COIN_RADIUS = 0.3;
export const COIN_SPACING = 2.6;
export const COIN_Y = 0.65;
export const POWERUP_Y = 0.9;
export const POWERUP_RADIUS = 0.45;
/** Extra along-track room kept between pickups and obstacle faces in the same lane. */
export const PICKUP_ALONG_MARGIN = 1.2;

/** @type {readonly ObstacleAction[]} */
const ACTIONS = ['jump', 'slide', 'lane'];
/** @type {readonly PowerupType[]} */
const POWERUP_POOL = ['magnet', 'shield', 'multiplier', 'dash'];
const POWERUP_WEIGHTS = [0.3, 0.25, 0.27, 0.18];

/**
 * @param {number} a
 * @param {number} b
 * @param {number} k
 */
const lerp = (a, b, k) => a + (b - a) * k;

/**
 * @param {JunctionType} type
 * @param {'left' | 'right'} side
 */
export function junctionAllows(type, side) {
  return side === 'left' ? type !== 'R' : type !== 'L';
}

/**
 * Minimum gap after a row's trailing edge so the next required action is at least
 * MIN_ACTION_GAP_TIME seconds away at the speed the player will have there.
 * @param {number} endD
 * @param {Tuning} t
 */
export function minActionGap(endD, t) {
  return MIN_ACTION_GAP_TIME * baseSpeedAt(endD + MIN_ACTION_GAP_TIME * t.speedMax, t);
}

/**
 * True when a pickup sphere stays clear of an obstacle collider. In the obstacle's own lane an
 * extra along-track margin keeps the pickup reachable before/after the obstacle.
 * @param {number} d
 * @param {number} lane
 * @param {number} y
 * @param {number} radius
 * @param {number} alongMargin
 * @param {ObstacleSpawn} o
 * @param {Tuning} t
 */
export function pickupClearOf(d, lane, y, radius, alongMargin, o, t) {
  const def = OBSTACLE_DEFS[o.type];
  const dx = Math.abs(laneOffset(lane, t.laneWidth) - laneOffset(o.lane, t.laneWidth));
  if (dx >= def.halfWidth + radius) return true;
  if (Math.abs(d - o.d) >= def.depth / 2 + radius + alongMargin) return true;
  return y + radius <= def.y0 || y - radius >= def.y1;
}

/**
 * @param {number} seed
 * @param {Tuning} t live tuning (read when each leg is generated)
 */
export function createGenerator(seed, t) {
  const rng = createRng(seed);
  let legIndex = 0;
  let nextStartD = 0;
  let lastRowEnd = -Infinity;
  let lastPowerupD = 0;
  /** @type {number | null} */
  let powerupTarget = null;
  /** @type {JunctionType | null} */
  let forcedJunction = null;

  /** @param {number} startD */
  function junctionInterval(startD) {
    const centre = lerp(470, 280, speedRamp01(startD, t));
    const interval = centre + rng.range(-30, 30);
    return Math.min(JUNCTION_MAX_INTERVAL, Math.max(JUNCTION_MIN_INTERVAL, interval));
  }

  /**
   * @param {number} startD
   * @param {number} diff
   * @param {'normal' | 'comboWall' | 'comboLane'} mode
   * @returns {ObstacleRow}
   */
  function buildRow(startD, diff, mode) {
    /** @type {number[]} */
    let lanes;
    /** @type {ObstacleId[]} */
    const types = [];
    if (mode === 'comboWall') {
      lanes = [0, 1, 2];
      const action = rng.chance(0.7) ? 'jump' : 'slide';
      const type = rng.pick(OBSTACLES_BY_ACTION[action]);
      for (let i = 0; i < LANE_COUNT; i++) types.push(type);
    } else if (mode === 'comboLane') {
      const free = rng.int(0, LANE_COUNT - 1);
      lanes = [0, 1, 2].filter((lane) => lane !== free);
      const type = rng.pick(OBSTACLES_BY_ACTION.lane);
      for (let i = 0; i < lanes.length; i++) types.push(type);
    } else {
      const pFull = lerp(0.04, 0.22, diff);
      const pDouble = lerp(0.18, 0.5, diff);
      const r = rng.next();
      const count = r < pFull ? 3 : r < pFull + pDouble ? 2 : 1;
      lanes = rng.shuffle([0, 1, 2]).slice(0, count);
      const weights = count === 3 ? [0.4, 0.35, 0.25] : [0.3, 0.25, 0.45];
      const actions = lanes.map(() => rng.weighted(ACTIONS, weights));
      const laneBlockers = actions.filter((a) => a === 'lane').length;
      if (count === LANE_COUNT && laneBlockers === count) {
        actions[rng.int(0, count - 1)] = rng.chance(0.5) ? 'jump' : 'slide';
      }
      for (let i = 0; i < actions.length; i++) {
        const sameAsFirst = i > 0 && actions[i] === actions[0] && rng.chance(0.6);
        types.push(sameAsFirst ? types[0] : rng.pick(OBSTACLES_BY_ACTION[actions[i]]));
      }
    }
    /** @type {ObstacleSpawn[]} */
    const obstacles = [];
    let endD = startD;
    for (let i = 0; i < lanes.length; i++) {
      const def = OBSTACLE_DEFS[types[i]];
      obstacles.push({ type: types[i], d: startD + def.depth / 2, lane: lanes[i] });
      endD = Math.max(endD, startD + def.depth);
    }
    return { d: startD, endD, obstacles, combo: mode !== 'normal' };
  }

  /** @param {Leg} leg */
  function buildRows(leg) {
    const zoneStart = leg.index === 0 ? START_CLEAR : leg.startD + CLEAR_AFTER_JUNCTION;
    const zoneEnd = leg.junctionD - CLEAR_BEFORE_JUNCTION;
    let d = zoneStart + rng.range(0, 6);
    if (Number.isFinite(lastRowEnd)) d = Math.max(d, lastRowEnd + minActionGap(lastRowEnd, t));
    /** @type {'normal' | 'comboWall' | 'comboLane'} */
    let mode = 'normal';
    for (;;) {
      const diff = difficultyAt(d, t);
      if (mode === 'normal' && diff > 0.08 && rng.chance(lerp(0, 0.35, diff))) mode = 'comboWall';
      const row = buildRow(d, diff, mode);
      if (row.endD > zoneEnd) break;
      leg.rows.push(row);
      for (const o of row.obstacles) leg.obstacles.push(o);
      lastRowEnd = row.endD;
      const v = baseSpeedAt(row.endD, t);
      const minGap = minActionGap(row.endD, t);
      let gap;
      if (mode === 'comboWall') {
        mode = 'comboLane';
        gap = Math.max(minGap, v * rng.range(0.75, 0.9));
      } else {
        mode = 'normal';
        const seconds = rng.chance(lerp(0.15, 0.06, diff))
          ? rng.range(2.4, 3.4)
          : lerp(2.0, 0.85, diff) * rng.range(0.9, 1.25);
        gap = Math.max(minGap, v * seconds);
      }
      d = row.endD + gap;
    }
  }

  /**
   * @param {Leg} leg
   * @param {number} d
   * @param {number} lane
   * @param {number} y
   * @param {number} lo
   * @param {number} hi
   */
  function tryAddCoin(leg, d, lane, y, lo, hi) {
    if (d < lo || d > hi || lane < 0 || lane >= LANE_COUNT) return;
    for (const o of leg.obstacles) {
      if (!pickupClearOf(d, lane, y, COIN_RADIUS, PICKUP_ALONG_MARGIN, o, t)) return;
    }
    for (const c of leg.coins) {
      if (c.lane === lane && Math.abs(c.d - d) < 1.2 && Math.abs(c.y - y) < 0.6) return;
    }
    leg.coins.push({ d, lane, y });
  }

  /**
   * @param {Leg} leg
   * @param {number} a
   * @param {number} b
   * @param {number} lane
   * @param {number} lo
   * @param {number} hi
   */
  function coinLine(leg, a, b, lane, lo, hi) {
    const count = Math.min(10, Math.floor((b - a) / COIN_SPACING) + 1);
    const start = a + (b - a - (count - 1) * COIN_SPACING) / 2;
    for (let i = 0; i < count; i++) tryAddCoin(leg, start + i * COIN_SPACING, lane, COIN_Y, lo, hi);
  }

  /**
   * @param {Leg} leg
   * @param {number} a
   * @param {number} b
   * @param {number} lo
   * @param {number} hi
   */
  function coinZigZag(leg, a, b, lo, hi) {
    const v = baseSpeedAt(a, t);
    const step = Math.max(COIN_SPACING, v * 0.12);
    const switchGap = Math.max(step, v * 0.2);
    let lane = rng.chance(0.5) ? 0 : LANE_COUNT - 1;
    let dir = lane === 0 ? 1 : -1;
    let d = a;
    while (d <= b) {
      for (let i = 0; i < 3 && d <= b; i++) {
        tryAddCoin(leg, d, lane, COIN_Y, lo, hi);
        d += step;
      }
      d += switchGap - step;
      if (lane + dir < 0 || lane + dir >= LANE_COUNT) dir = -dir;
      lane += dir;
    }
  }

  /**
   * Coins following the jump arc over a jumpable obstacle.
   * @param {Leg} leg
   * @param {ObstacleSpawn} o
   * @param {number} lo
   * @param {number} hi
   */
  function coinArc(leg, o, lo, hi) {
    const length = baseSpeedAt(o.d, t) * t.jumpAirTime;
    const count = 7;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const y = COIN_Y + t.jumpApex * 4 * u * (1 - u);
      tryAddCoin(leg, o.d + (u - 0.5) * length, o.lane, y, lo, hi);
    }
  }

  /** @param {Leg} leg */
  function buildCoins(leg) {
    const lo = leg.index === 0 ? 12 : leg.startD + PICKUP_CLEAR_AFTER_JUNCTION;
    const hi = leg.junctionD - PICKUP_CLEAR_BEFORE_JUNCTION;
    let cursor = lo;
    for (let i = 0; i <= leg.rows.length; i++) {
      const row = leg.rows[i];
      const a = cursor;
      const b = row ? row.d - 2 : hi;
      if (row) cursor = Math.max(cursor, row.endD + 2);
      const len = b - a;
      if (len < 8) continue;
      const r = rng.next();
      if (len >= 30 && r < 0.25) coinZigZag(leg, a, b, lo, hi);
      else if (r < 0.7) coinLine(leg, a, b, rng.int(0, LANE_COUNT - 1), lo, hi);
    }
    for (const row of leg.rows) {
      const jumpable = row.obstacles.find((o) => OBSTACLE_DEFS[o.type].action === 'jump');
      if (jumpable && rng.chance(0.45)) {
        coinArc(leg, jumpable, lo, hi);
        continue;
      }
      const free = [0, 1, 2].filter((lane) => !row.obstacles.some((o) => o.lane === lane));
      if (free.length > 0 && rng.chance(0.3)) {
        coinLine(leg, row.d - 6, row.endD + 6, rng.pick(free), lo, hi);
      }
    }
    leg.coins.sort((p, q) => p.d - q.d);
  }

  /**
   * Searches outward from `target` for a lane position clear of obstacles.
   * @param {Leg} leg
   * @param {number} target
   * @param {number} a
   * @param {number} b
   * @returns {{ d: number, lane: number } | null}
   */
  function findPowerupSpot(leg, target, a, b) {
    const lanes = rng.shuffle([0, 1, 2]);
    const centre = Math.min(b, Math.max(a, target));
    const step = 0.5;
    const maxK = Math.ceil((b - a) / step) * 2 + 1;
    for (let k = 0; k <= maxK; k++) {
      const offset = (k % 2 === 1 ? 1 : -1) * Math.ceil(k / 2) * step;
      const d = centre + offset;
      if (d < a || d > b) continue;
      for (const lane of lanes) {
        let clear = true;
        for (const o of leg.obstacles) {
          if (!pickupClearOf(d, lane, POWERUP_Y, POWERUP_RADIUS, 2, o, t)) {
            clear = false;
            break;
          }
        }
        if (clear) return { d, lane };
      }
    }
    return null;
  }

  /** @param {Leg} leg */
  function buildPowerups(leg) {
    const lo = leg.index === 0 ? 30 : leg.startD + PICKUP_CLEAR_AFTER_JUNCTION;
    const hi = leg.junctionD - PICKUP_CLEAR_BEFORE_JUNCTION;
    for (;;) {
      if (lastPowerupD + POWERUP_MAX_INTERVAL < lo) {
        // The whole window fell into a junction gap; restart the schedule from this leg.
        lastPowerupD = lo - POWERUP_MIN_INTERVAL;
        powerupTarget = null;
      }
      const windowLo = lastPowerupD + POWERUP_MIN_INTERVAL;
      const windowHi = lastPowerupD + POWERUP_MAX_INTERVAL;
      if (windowLo > hi) break;
      if (powerupTarget === null) {
        powerupTarget = lastPowerupD + rng.range(POWERUP_MIN_INTERVAL, POWERUP_MAX_INTERVAL);
      }
      // Defer to the next leg only if it can still host the power-up inside the window.
      const nextLegLo = leg.junctionD + PICKUP_CLEAR_AFTER_JUNCTION;
      if (powerupTarget > hi && windowHi >= nextLegLo) break;
      const a = Math.max(windowLo, lo);
      const b = Math.min(windowHi, hi);
      const spot = a <= b ? findPowerupSpot(leg, powerupTarget, a, b) : null;
      if (spot === null) break;
      const type = rng.weighted(POWERUP_POOL, POWERUP_WEIGHTS);
      leg.powerups.push({ type, d: spot.d, lane: spot.lane, y: POWERUP_Y });
      leg.coins = leg.coins.filter((c) => c.lane !== spot.lane || Math.abs(c.d - spot.d) > 1.5);
      lastPowerupD = spot.d;
      powerupTarget = null;
    }
  }

  /** @returns {Leg} */
  function nextLeg() {
    const index = legIndex++;
    const startD = nextStartD;
    const junctionD =
      index === 0 ? FIRST_JUNCTION_D + rng.range(-12, 12) : startD + junctionInterval(startD);
    const rolled = rng.pick(JUNCTION_TYPES);
    const junction = forcedJunction ?? rolled;
    forcedJunction = null;
    /** @type {Leg} */
    const leg = {
      index,
      startD,
      junctionD,
      junction,
      rows: [],
      obstacles: [],
      coins: [],
      powerups: [],
    };
    buildRows(leg);
    buildCoins(leg);
    buildPowerups(leg);
    nextStartD = junctionD;
    return leg;
  }

  return {
    seed,
    nextLeg,
    /**
     * Debug: forces the type of the next junction that has not been generated yet.
     * @param {JunctionType | null} type
     */
    forceNextJunction(type) {
      forcedJunction = type;
    },
  };
}

/** @typedef {ReturnType<typeof createGenerator>} Generator */
