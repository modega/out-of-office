/**
 * Power-up timers (§7). Pure and allocation-free.
 */

/** @typedef {import('../core/tuning.js').Tuning} Tuning */
/** @typedef {'magnet' | 'shield' | 'multiplier' | 'dash'} PowerupType */

/** @type {readonly PowerupType[]} */
export const POWERUP_TYPES = ['magnet', 'shield', 'multiplier', 'dash'];

export function createPowerups() {
  return {
    magnet: 0,
    shield: false,
    multiplier: 0,
    dash: 0,
    dashGrace: 0,
    /** Post-shield invulnerability. */
    invuln: 0,
  };
}

/** @typedef {ReturnType<typeof createPowerups>} PowerupState */

/** @param {PowerupState} p */
export function resetPowerups(p) {
  Object.assign(p, createPowerups());
}

/**
 * Activates a power-up; picking one up while active refreshes its timer.
 * @param {PowerupState} p
 * @param {PowerupType} type
 * @param {Tuning} t
 */
export function activatePowerup(p, type, t) {
  switch (type) {
    case 'magnet':
      p.magnet = t.magnetTime;
      break;
    case 'shield':
      p.shield = true;
      break;
    case 'multiplier':
      p.multiplier = t.multiplierTime;
      break;
    case 'dash':
      p.dash = t.dashTime;
      p.dashGrace = 0;
      break;
  }
}

/**
 * @param {PowerupState} p
 * @param {number} dt
 * @param {Tuning} t
 */
export function updatePowerups(p, dt, t) {
  p.magnet = Math.max(0, p.magnet - dt);
  p.multiplier = Math.max(0, p.multiplier - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  if (p.dash > 0) {
    p.dash -= dt;
    if (p.dash <= 0) {
      p.dashGrace = Math.max(0, t.dashGraceTime + p.dash);
      p.dash = 0;
    }
  } else if (p.dashGrace > 0) {
    p.dashGrace = Math.max(0, p.dashGrace - dt);
  }
}

/** @param {PowerupState} p */
export function isDashing(p) {
  return p.dash > 0;
}

/**
 * Dash, the dash grace period and post-shield invulnerability ignore obstacles.
 * @param {PowerupState} p
 */
export function isInvincible(p) {
  return p.dash > 0 || p.dashGrace > 0 || p.invuln > 0;
}

/** @param {PowerupState} p */
export function isMagnetActive(p) {
  return p.magnet > 0 || p.dash > 0;
}

/** @param {PowerupState} p */
export function scoreMultiplier(p) {
  return p.multiplier > 0 ? 2 : 1;
}

/**
 * @param {PowerupState} p
 * @param {Tuning} t
 */
export function speedMultiplier(p, t) {
  return p.dash > 0 ? t.dashSpeedFactor : 1;
}

/**
 * Consumes the shield for a head-on hit or stumble. Never called for a missed turn.
 * @param {PowerupState} p
 * @param {Tuning} t
 * @returns {boolean} true when the hit was absorbed
 */
export function tryAbsorbHit(p, t) {
  if (!p.shield) return false;
  p.shield = false;
  p.invuln = t.shieldInvulnTime;
  return true;
}

/**
 * Remaining fraction (0..1) for the HUD radial timer; 0 means inactive.
 * @param {PowerupState} p
 * @param {PowerupType} type
 * @param {Tuning} t
 */
export function powerupFraction(p, type, t) {
  switch (type) {
    case 'magnet':
      return t.magnetTime > 0 ? p.magnet / t.magnetTime : 0;
    case 'shield':
      if (p.shield) return 1;
      return t.shieldInvulnTime > 0 ? p.invuln / t.shieldInvulnTime : 0;
    case 'multiplier':
      return t.multiplierTime > 0 ? p.multiplier / t.multiplierTime : 0;
    case 'dash':
      if (p.dash > 0) return t.dashTime > 0 ? p.dash / t.dashTime : 0;
      return 0;
  }
  return 0;
}
