/** @typedef {import('../core/tuning.js').Tuning} Tuning */

/**
 * Base run speed at a track distance. Uses v² = v0² + 2·a·d with a = (vMax − v0) / rampTime,
 * which is exactly the §3 linear ramp (12 → 28 m/s over 150 s) for an uninterrupted run, but
 * keyed on distance so the pure generator knows the speed at any point of the track.
 * @param {number} d metres along the track
 * @param {Tuning} t
 */
export function baseSpeedAt(d, t) {
  if (t.speedRampTime <= 0 || t.speedMax <= t.speedStart) return t.speedMax;
  const accel = (t.speedMax - t.speedStart) / t.speedRampTime;
  const v = Math.sqrt(t.speedStart * t.speedStart + 2 * accel * Math.max(0, d));
  return Math.min(v, t.speedMax);
}

/**
 * 0 at the start speed, 1 once the top speed is reached.
 * @param {number} d
 * @param {Tuning} t
 */
export function speedRamp01(d, t) {
  if (t.speedMax <= t.speedStart) return 1;
  return (baseSpeedAt(d, t) - t.speedStart) / (t.speedMax - t.speedStart);
}

/**
 * Difficulty 0..1 used for obstacle density, multi-lane blocks and combos.
 * @param {number} d
 * @param {Tuning} t
 */
export function difficultyAt(d, t) {
  return Math.min(1, Math.max(0, d / t.difficultyDistance));
}
