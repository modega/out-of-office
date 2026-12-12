/**
 * Kinematic runner state (§2, §3): lanes, jump with input buffer, slide and air slam.
 * Pure and allocation-free; the game owns one instance and steps it at a fixed rate.
 */

/** @typedef {import('../core/tuning.js').Tuning} Tuning */

export const LANE_COUNT = 3;

export const EV_JUMP = 1;
export const EV_LAND = 2;
export const EV_SLIDE = 4;
export const EV_LANE = 8;

const SLAM_GRAVITY_SCALE = 1.5;

/**
 * Lateral offset of a lane centre; lane 1 is the middle lane.
 * @param {number} lane
 * @param {number} laneWidth
 */
export function laneOffset(lane, laneWidth) {
  return (lane - (LANE_COUNT - 1) / 2) * laneWidth;
}

export function createPlayer() {
  return {
    /** Target lane index (0 = left). */
    lane: 1,
    /** Lane the current lane change started from; stumbles bounce back to it. */
    fromLane: 1,
    lateral: 0,
    laneStartX: 0,
    /** Lane change progress 0..1 (1 = settled). */
    laneT: 1,
    /** Feet height above the deck. */
    y: 0,
    vy: 0,
    airborne: false,
    slamming: false,
    slideAfterLanding: false,
    jumpBuffer: 0,
    slideTimer: 0,
    /** EV_* flags accumulated since the owner last cleared them. */
    events: 0,
  };
}

/** @typedef {ReturnType<typeof createPlayer>} PlayerState */

/** @param {PlayerState} p */
export function resetPlayer(p) {
  Object.assign(p, createPlayer());
}

/** @param {Tuning} t */
export function jumpVelocity(t) {
  return (4 * t.jumpApex) / t.jumpAirTime;
}

/** @param {Tuning} t */
export function gravity(t) {
  return (8 * t.jumpApex) / (t.jumpAirTime * t.jumpAirTime);
}

/**
 * @param {PlayerState} p
 * @param {Tuning} t
 */
function startJump(p, t) {
  p.airborne = true;
  p.vy = jumpVelocity(t);
  p.slideTimer = 0;
  p.slamming = false;
  p.slideAfterLanding = false;
  p.jumpBuffer = 0;
  p.events |= EV_JUMP;
}

/**
 * Jumps when grounded (also cancelling a slide); in the air the press is buffered.
 * @param {PlayerState} p
 * @param {Tuning} t
 * @returns {boolean} true if a jump started now
 */
export function requestJump(p, t) {
  if (p.airborne) {
    p.jumpBuffer = t.jumpBufferTime;
    return false;
  }
  startJump(p, t);
  return true;
}

/**
 * Slides when grounded; in the air it slams down and slides on landing.
 * @param {PlayerState} p
 * @param {Tuning} t
 */
export function requestSlide(p, t) {
  if (p.airborne) {
    p.slamming = true;
    p.vy = Math.min(p.vy, -t.slamSpeed);
    p.slideAfterLanding = true;
    p.jumpBuffer = 0;
    return;
  }
  p.slideTimer = t.slideDuration;
  p.events |= EV_SLIDE;
}

/**
 * @param {PlayerState} p
 * @param {-1 | 1} dir -1 = left, 1 = right
 * @returns {boolean} false when already in the outermost lane
 */
export function requestLaneChange(p, dir) {
  const target = p.lane + dir;
  if (target < 0 || target >= LANE_COUNT) return false;
  p.fromLane = p.lane;
  p.lane = target;
  p.laneStartX = p.lateral;
  p.laneT = 0;
  p.events |= EV_LANE;
  return true;
}

/**
 * Glancing-hit response: return to the lane the last change started from.
 * @param {PlayerState} p
 */
export function bounceBack(p) {
  p.lane = p.fromLane;
  p.laneStartX = p.lateral;
  p.laneT = 0;
}

/**
 * Advances lanes, vertical motion and slide timers by one fixed step.
 * @param {PlayerState} p
 * @param {number} dt
 * @param {Tuning} t
 * @param {number} groundY height of the surface under the player (deck = 0, lower over water)
 */
export function stepPlayer(p, dt, t, groundY) {
  const targetX = laneOffset(p.lane, t.laneWidth);
  if (p.laneT < 1) {
    p.laneT = Math.min(1, p.laneT + dt / t.laneChangeTime);
    const k = p.laneT * p.laneT * (3 - 2 * p.laneT);
    p.lateral = p.laneStartX + (targetX - p.laneStartX) * k;
    if (p.laneT >= 1) p.fromLane = p.lane;
  } else {
    p.lateral = targetX;
  }

  if (!p.airborne && p.y > groundY + 1e-4) {
    p.airborne = true;
    p.vy = 0;
  }
  if (p.airborne) {
    const g = gravity(t) * (p.slamming ? SLAM_GRAVITY_SCALE : 1);
    p.y += p.vy * dt - 0.5 * g * dt * dt;
    p.vy -= g * dt;
    if (p.y <= groundY) {
      p.y = groundY;
      p.vy = 0;
      p.airborne = false;
      p.slamming = false;
      p.events |= EV_LAND;
      if (p.jumpBuffer > 0) {
        startJump(p, t);
      } else if (p.slideAfterLanding) {
        p.slideAfterLanding = false;
        p.slideTimer = t.slideDuration;
        p.events |= EV_SLIDE;
      }
    }
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  }

  if (p.slideTimer > 0) p.slideTimer = Math.max(0, p.slideTimer - dt);
}

/**
 * @param {PlayerState} p
 * @param {Tuning} t
 */
export function playerHeight(p, t) {
  return p.slideTimer > 0 ? t.slideHeight : t.standHeight;
}
