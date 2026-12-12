import { describe, expect, it } from 'vitest';
import { createTuning } from '../../src/core/tuning.js';
import { baseSpeedAt } from '../../src/systems/speed.js';
import {
  bounceBack,
  createPlayer,
  laneOffset,
  playerHeight,
  requestJump,
  requestLaneChange,
  requestSlide,
  stepPlayer,
} from '../../src/systems/player.js';

const DT = 1 / 60;
const t = createTuning();

/**
 * @param {ReturnType<typeof createPlayer>} p
 * @param {number} seconds
 */
function run(p, seconds) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) stepPlayer(p, DT, t, 0);
}

describe('speed curve', () => {
  it('ramps linearly in time from 12 to 28 m/s over 150 s, then holds', () => {
    let d = 0;
    for (let i = 0; i <= 200 * 60; i++) {
      const time = i * DT;
      const v = baseSpeedAt(d, t);
      const expected = Math.min(28, 12 + (16 * time) / 150);
      expect(Math.abs(v - expected)).toBeLessThan(0.05);
      d += v * DT;
    }
    expect(baseSpeedAt(1e6, t)).toBe(28);
  });
});

describe('player kinematics', () => {
  it('jumps to a 1.6 m apex and stays about 0.7 s in the air', () => {
    const p = createPlayer();
    requestJump(p, t);
    let apex = 0;
    let time = 0;
    while (p.airborne) {
      stepPlayer(p, DT, t, 0);
      apex = Math.max(apex, p.y);
      time += DT;
    }
    expect(apex).toBeCloseTo(1.6, 1);
    expect(time).toBeGreaterThan(0.68);
    expect(time).toBeLessThan(0.73);
  });

  it('buffers a jump pressed within 120 ms before landing', () => {
    const p = createPlayer();
    requestJump(p, t);
    run(p, 0.6);
    expect(p.airborne).toBe(true);
    requestJump(p, t);
    run(p, 0.15);
    expect(p.airborne).toBe(true);
    expect(p.vy).toBeGreaterThan(0);
  });

  it('does not buffer a jump pressed too early', () => {
    const p = createPlayer();
    requestJump(p, t);
    run(p, 0.4);
    requestJump(p, t);
    run(p, 0.36);
    expect(p.airborne).toBe(false);
  });

  it('slides for 0.75 s with a 0.8 m hitbox', () => {
    const p = createPlayer();
    requestSlide(p, t);
    expect(playerHeight(p, t)).toBe(0.8);
    run(p, 0.7);
    expect(playerHeight(p, t)).toBe(0.8);
    run(p, 0.1);
    expect(playerHeight(p, t)).toBe(1.8);
  });

  it('slams down in the air and then slides', () => {
    const p = createPlayer();
    requestJump(p, t);
    run(p, 0.2);
    requestSlide(p, t);
    let time = 0;
    while (p.airborne) {
      stepPlayer(p, DT, t, 0);
      time += DT;
    }
    expect(time).toBeLessThan(0.15);
    expect(playerHeight(p, t)).toBe(0.8);
  });

  it('changes lane in 0.15 s and clamps at the outer lanes', () => {
    const p = createPlayer();
    expect(requestLaneChange(p, -1)).toBe(true);
    run(p, 0.1);
    expect(p.lateral).toBeGreaterThan(laneOffset(0, t.laneWidth));
    run(p, 0.06);
    expect(p.lateral).toBeCloseTo(-2.2, 5);
    expect(requestLaneChange(p, -1)).toBe(false);
  });

  it('bounces back to the original lane after a glancing hit', () => {
    const p = createPlayer();
    requestLaneChange(p, 1);
    run(p, 0.05);
    bounceBack(p);
    run(p, 0.2);
    expect(p.lane).toBe(1);
    expect(p.lateral).toBeCloseTo(0, 5);
  });
});
