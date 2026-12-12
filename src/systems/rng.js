/**
 * Small seeded PRNG (mulberry32) with helpers. Pure: no three.js, no globals.
 */

/**
 * @typedef {object} Rng
 * @property {number} seed
 * @property {() => number} next Uniform float in [0, 1).
 * @property {(min: number, max: number) => number} range Uniform float in [min, max).
 * @property {(min: number, max: number) => number} int Uniform integer in [min, max] (inclusive).
 * @property {(p: number) => boolean} chance True with probability p.
 * @property {<T>(items: readonly T[]) => T} pick Uniformly picks one item.
 * @property {<T>(items: readonly T[], weights: readonly number[]) => T} weighted Weighted pick.
 * @property {<T>(items: T[]) => T[]} shuffle In-place Fisher-Yates shuffle.
 */

/**
 * @param {number} seed
 * @returns {Rng}
 */
export function createRng(seed) {
  let state = seed >>> 0;

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /** @type {Rng} */
  const rng = {
    seed: seed >>> 0,
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (p) => next() < p,
    pick: (items) => items[Math.floor(next() * items.length)],
    weighted: (items, weights) => {
      let total = 0;
      for (let i = 0; i < weights.length; i++) total += weights[i];
      let r = next() * total;
      for (let i = 0; i < items.length; i++) {
        r -= weights[i];
        if (r < 0) return items[i];
      }
      return items[items.length - 1];
    },
    shuffle: (items) => {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = items[i];
        items[i] = items[j];
        items[j] = tmp;
      }
      return items;
    },
  };
  return rng;
}

/**
 * Hashes any string to a 32-bit unsigned seed (FNV-1a).
 * @param {string} text
 */
export function hashSeed(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Reads `?seed=` from a URL query string. Numeric seeds are used as-is, other text is hashed.
 * @param {string} search e.g. `location.search`
 * @returns {number | null}
 */
export function parseSeedParam(search) {
  const raw = new URLSearchParams(search).get('seed');
  if (raw === null || raw.trim() === '') return null;
  const trimmed = raw.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) >>> 0 : hashSeed(trimmed);
}

/** Random seed for runs without `?seed=`. */
export function randomSeed() {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}
