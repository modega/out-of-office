import { describe, expect, it } from 'vitest';
import { createTuning } from '../../src/core/tuning.js';
import {
  activatePowerup,
  createPowerups,
  isDashing,
  isInvincible,
  isMagnetActive,
  powerupFraction,
  scoreMultiplier,
  speedMultiplier,
  tryAbsorbHit,
  updatePowerups,
} from '../../src/systems/powerups.js';

const t = createTuning();

/**
 * @param {ReturnType<typeof createPowerups>} p
 * @param {number} seconds
 */
function advance(p, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++) updatePowerups(p, 1 / 60, t);
}

describe('power-up timers', () => {
  it('runs the magnet for 10 s and refreshes on pickup', () => {
    const p = createPowerups();
    activatePowerup(p, 'magnet', t);
    advance(p, 6);
    expect(isMagnetActive(p)).toBe(true);
    expect(powerupFraction(p, 'magnet', t)).toBeCloseTo(0.4, 2);
    activatePowerup(p, 'magnet', t);
    expect(powerupFraction(p, 'magnet', t)).toBe(1);
    advance(p, 9.9);
    expect(isMagnetActive(p)).toBe(true);
    advance(p, 0.2);
    expect(isMagnetActive(p)).toBe(false);
  });

  it('doubles the score for 10 s', () => {
    const p = createPowerups();
    expect(scoreMultiplier(p)).toBe(1);
    activatePowerup(p, 'multiplier', t);
    advance(p, 9.9);
    expect(scoreMultiplier(p)).toBe(2);
    advance(p, 0.2);
    expect(scoreMultiplier(p)).toBe(1);
  });

  it('absorbs one hit with the shield, then gives 1 s of invulnerability', () => {
    const p = createPowerups();
    expect(tryAbsorbHit(p, t)).toBe(false);
    activatePowerup(p, 'shield', t);
    expect(powerupFraction(p, 'shield', t)).toBe(1);
    expect(tryAbsorbHit(p, t)).toBe(true);
    expect(isInvincible(p)).toBe(true);
    expect(tryAbsorbHit(p, t)).toBe(false);
    advance(p, 0.9);
    expect(isInvincible(p)).toBe(true);
    advance(p, 0.2);
    expect(isInvincible(p)).toBe(false);
  });

  it('dashes for 3 s at 1.8× with magnet and invincibility, then 1 s of grace', () => {
    const p = createPowerups();
    activatePowerup(p, 'dash', t);
    expect(isDashing(p)).toBe(true);
    expect(speedMultiplier(p, t)).toBe(1.8);
    expect(isMagnetActive(p)).toBe(true);
    expect(isInvincible(p)).toBe(true);
    advance(p, 2.9);
    expect(isDashing(p)).toBe(true);
    activatePowerup(p, 'dash', t);
    advance(p, 2.9);
    expect(isDashing(p)).toBe(true);
    advance(p, 0.2);
    expect(isDashing(p)).toBe(false);
    expect(speedMultiplier(p, t)).toBe(1);
    expect(isMagnetActive(p)).toBe(false);
    expect(isInvincible(p)).toBe(true);
    advance(p, 0.95);
    expect(isInvincible(p)).toBe(false);
  });
});
