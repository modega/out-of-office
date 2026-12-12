/**
 * Gameplay tuning (§3 and related timings). Plain data with no three.js dependency so pure
 * systems and tests can share it. The debug GUI mutates the live `tuning` instance.
 */
export function createTuning() {
  return {
    laneWidth: 2.2,
    laneChangeTime: 0.15,
    speedStart: 12,
    speedMax: 28,
    speedRampTime: 150,
    jumpApex: 1.6,
    jumpAirTime: 0.7,
    jumpBufferTime: 0.12,
    slamSpeed: 24,
    slideDuration: 0.75,
    standHeight: 1.8,
    slideHeight: 0.8,
    playerWidth: 0.6,
    playerDepth: 0.5,
    turnWindowTime: 0.6,
    glancingTolerance: 0.3,
    stumbleWindow: 6,
    stumbleSlowTime: 0.9,
    stumbleSlowFactor: 0.55,
    shieldInvulnTime: 1,
    magnetTime: 10,
    magnetRadius: 6,
    multiplierTime: 10,
    dashTime: 3,
    dashSpeedFactor: 1.8,
    dashGraceTime: 1,
    coinValue: 1.2,
    difficultyDistance: 4000,
  };
}

/** @typedef {ReturnType<typeof createTuning>} Tuning */

/** Live tuning used by the running game. */
export const tuning = createTuning();
