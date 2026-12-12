import { describe, expect, it } from 'vitest';
import {
  HIGH_SCORE_KEY,
  addCoin,
  addDistance,
  createScore,
  displayScore,
  loadBest,
  scoreBreakdown,
  submitScore,
} from '../../src/systems/scoring.js';

function memoryStorage() {
  /** @type {Map<string, string>} */
  const map = new Map();
  return {
    map,
    /** @param {string} k */
    getItem: (k) => map.get(k) ?? null,
    /** @param {string} k @param {string} v */
    setItem: (k, v) => void map.set(k, v),
  };
}

describe('scoring', () => {
  it('adds metres × multiplier and 1.2 × multiplier per coin', () => {
    const s = createScore();
    addDistance(s, 10, 1);
    addDistance(s, 5, 2);
    addCoin(s, 1, 1.2);
    addCoin(s, 2, 1.2);
    expect(s.metres).toBe(15);
    expect(s.coins).toBe(2);
    expect(s.score).toBeCloseTo(10 + 10 + 1.2 + 2.4, 10);
  });

  it('displays the floored score', () => {
    const s = createScore();
    addDistance(s, 41.99, 1);
    expect(displayScore(s)).toBe(41);
  });

  it('breaks the score into metres, coins and multiplier bonus that add up', () => {
    const s = createScore();
    for (let i = 0; i < 600; i++) addDistance(s, 0.37, i < 200 ? 2 : 1);
    for (let i = 0; i < 13; i++) addCoin(s, i < 5 ? 2 : 1, 1.2);
    const b = scoreBreakdown(s, 1.2);
    expect(b.metres).toBe(Math.floor(s.metres));
    expect(b.coins).toBe(Math.floor(13 * 1.2));
    expect(b.metres + b.coins + b.bonus).toBe(b.total);
    expect(b.total).toBe(displayScore(s));
    expect(b.bonus).toBeGreaterThan(70);
  });

  it('saves the best score under ooo.highScore only when it is a record', () => {
    const storage = memoryStorage();
    expect(loadBest(storage)).toBe(0);
    expect(submitScore(storage, 120)).toEqual({ best: 120, isRecord: true });
    expect(storage.map.get(HIGH_SCORE_KEY)).toBe('120');
    expect(submitScore(storage, 80)).toEqual({ best: 120, isRecord: false });
    expect(loadBest(storage)).toBe(120);
    storage.setItem(HIGH_SCORE_KEY, 'garbage');
    expect(loadBest(storage)).toBe(0);
    expect(loadBest(null)).toBe(0);
  });
});
