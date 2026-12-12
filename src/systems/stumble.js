/**
 * Stumble rule (§4): a glancing hit opens a 6 s window during which the wife runs right behind
 * Gary; a second stumble inside the window ends the run. Pure.
 */

/** @typedef {import('../core/tuning.js').Tuning} Tuning */

export const WIFE_NEAR_GAP = 2.3;
export const WIFE_FAR_GAP = 24;

export function createStumble() {
  return { window: 0, slow: 0, wobble: 0, count: 0 };
}

/** @typedef {ReturnType<typeof createStumble>} StumbleState */

/** @param {StumbleState} s */
export function resetStumble(s) {
  s.window = 0;
  s.slow = 0;
  s.wobble = 0;
  s.count = 0;
}

/**
 * @param {StumbleState} s
 * @param {Tuning} t
 * @returns {'stumble' | 'caught'}
 */
export function registerStumble(s, t) {
  if (s.window > 0) return 'caught';
  s.window = t.stumbleWindow;
  s.slow = t.stumbleSlowTime;
  s.wobble = 0.6;
  s.count += 1;
  return 'stumble';
}

/**
 * @param {StumbleState} s
 * @param {number} dt
 */
export function updateStumble(s, dt) {
  s.window = Math.max(0, s.window - dt);
  s.slow = Math.max(0, s.slow - dt);
  s.wobble = Math.max(0, s.wobble - dt);
}

/**
 * Speed factor after a stumble: drops to `stumbleSlowFactor` and eases back to 1.
 * @param {StumbleState} s
 * @param {Tuning} t
 */
export function stumbleSpeedFactor(s, t) {
  if (s.slow <= 0 || t.stumbleSlowTime <= 0) return 1;
  const k = s.slow / t.stumbleSlowTime;
  return 1 - (1 - t.stumbleSlowFactor) * k;
}

/**
 * Distance (m) the wife aims to keep behind Gary.
 * @param {StumbleState} s
 */
export function wifeTargetGap(s) {
  return s.window > 0 ? WIFE_NEAR_GAP : WIFE_FAR_GAP;
}

/**
 * HUD closeness 0 (off-screen) .. 1 (right behind him).
 * @param {number} gap
 */
export function wifeCloseness(gap) {
  const k = (gap - WIFE_NEAR_GAP) / (WIFE_FAR_GAP - WIFE_NEAR_GAP);
  return 1 - Math.min(1, Math.max(0, k));
}
