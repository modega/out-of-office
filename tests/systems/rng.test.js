import { describe, expect, it } from 'vitest';
import { createRng, hashSeed, parseSeedParam } from '../../src/systems/rng.js';

describe('seeded RNG', () => {
  it('produces the same sequence for the same seed', () => {
    const a = createRng(123);
    const b = createRng(123);
    for (let i = 0; i < 1000; i++) expect(a.next()).toBe(b.next());
  });

  it('produces different sequences for different seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    const same = Array.from({ length: 50 }, () => a.next() === b.next()).filter(Boolean);
    expect(same.length).toBeLessThan(3);
  });

  it('keeps values in range and integers inclusive', () => {
    const rng = createRng(42);
    const seen = new Set();
    for (let i = 0; i < 5000; i++) {
      const f = rng.next();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const r = rng.range(-3, 5);
      expect(r).toBeGreaterThanOrEqual(-3);
      expect(r).toBeLessThan(5);
      const n = rng.int(2, 4);
      expect(Number.isInteger(n)).toBe(true);
      seen.add(n);
    }
    expect([...seen].sort()).toEqual([2, 3, 4]);
  });

  it('is roughly uniform', () => {
    const rng = createRng(7);
    const buckets = new Array(10).fill(0);
    const n = 20000;
    for (let i = 0; i < n; i++) buckets[Math.floor(rng.next() * 10)]++;
    for (const count of buckets) expect(Math.abs(count - n / 10)).toBeLessThan(n / 10 / 5);
  });

  it('weighted() respects zero weights and shuffle() keeps all items', () => {
    const rng = createRng(99);
    for (let i = 0; i < 200; i++) expect(rng.weighted(['a', 'b', 'c'], [1, 0, 1])).not.toBe('b');
    const items = [1, 2, 3, 4, 5, 6];
    expect(rng.shuffle([...items]).sort()).toEqual(items);
  });

  it('reads ?seed= from the URL', () => {
    expect(parseSeedParam('?seed=123')).toBe(123);
    expect(parseSeedParam('?seed=beach')).toBe(hashSeed('beach'));
    expect(parseSeedParam('?other=1')).toBeNull();
    expect(parseSeedParam('?seed=')).toBeNull();
  });
});
