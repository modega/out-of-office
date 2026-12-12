import { describe, expect, it } from 'vitest';
import { createTuning } from '../../src/core/tuning.js';
import {
  WIFE_FAR_GAP,
  WIFE_NEAR_GAP,
  createStumble,
  registerStumble,
  stumbleSpeedFactor,
  updateStumble,
  wifeCloseness,
  wifeTargetGap,
} from '../../src/systems/stumble.js';

const t = createTuning();

/**
 * @param {ReturnType<typeof createStumble>} s
 * @param {number} seconds
 */
function advance(s, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++) updateStumble(s, 1 / 60);
}

describe('stumble window', () => {
  it('turns a second stumble within 6 s into a catch', () => {
    const s = createStumble();
    expect(registerStumble(s, t)).toBe('stumble');
    advance(s, 5.9);
    expect(registerStumble(s, t)).toBe('caught');
  });

  it('allows another stumble once the 6 s window has passed', () => {
    const s = createStumble();
    registerStumble(s, t);
    advance(s, 6.05);
    expect(registerStumble(s, t)).toBe('stumble');
    expect(s.count).toBe(2);
  });

  it('brings the wife close during the window and lets her drop back after', () => {
    const s = createStumble();
    expect(wifeTargetGap(s)).toBe(WIFE_FAR_GAP);
    registerStumble(s, t);
    expect(wifeTargetGap(s)).toBe(WIFE_NEAR_GAP);
    expect(wifeCloseness(WIFE_NEAR_GAP)).toBe(1);
    advance(s, 6.1);
    expect(wifeTargetGap(s)).toBe(WIFE_FAR_GAP);
    expect(wifeCloseness(WIFE_FAR_GAP)).toBe(0);
  });

  it('slows Gary briefly and recovers', () => {
    const s = createStumble();
    expect(stumbleSpeedFactor(s, t)).toBe(1);
    registerStumble(s, t);
    expect(stumbleSpeedFactor(s, t)).toBeCloseTo(t.stumbleSlowFactor, 5);
    advance(s, t.stumbleSlowTime / 2);
    const mid = stumbleSpeedFactor(s, t);
    expect(mid).toBeGreaterThan(t.stumbleSlowFactor);
    expect(mid).toBeLessThan(1);
    advance(s, t.stumbleSlowTime);
    expect(stumbleSpeedFactor(s, t)).toBe(1);
  });
});
