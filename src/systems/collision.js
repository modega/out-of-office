/**
 * Kinematic AABB collision in track space (x = lateral, y = height, z = distance along track).
 * Pure and allocation-free: callers pass reusable box objects.
 */

/** @typedef {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number }} Box */
/** @typedef {import('./obstacleDefs.js').ObstacleDef} ObstacleDef */
/** @typedef {'none' | 'glancing' | 'headOn'} HitKind */

/** @returns {Box} */
export function createBox() {
  return { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 };
}

/**
 * Signed overlap of two 1D ranges (positive when they overlap).
 * @param {number} a0
 * @param {number} a1
 * @param {number} b0
 * @param {number} b1
 */
export function overlap1D(a0, a1, b0, b1) {
  return Math.min(a1, b1) - Math.max(a0, b0);
}

/**
 * @param {Box} a
 * @param {Box} b
 */
export function boxesOverlap(a, b) {
  return (
    overlap1D(a.x0, a.x1, b.x0, b.x1) > 0 &&
    overlap1D(a.y0, a.y1, b.y0, b.y1) > 0 &&
    overlap1D(a.z0, a.z1, b.z0, b.z1) > 0
  );
}

/**
 * Writes the collider of an obstacle placed at track distance `d`, lateral centre `x`.
 * @param {ObstacleDef} def
 * @param {number} d
 * @param {number} x
 * @param {Box} out
 */
export function obstacleBox(def, d, x, out) {
  out.x0 = x - def.halfWidth;
  out.x1 = x + def.halfWidth;
  out.y0 = def.y0;
  out.y1 = def.y1;
  out.z0 = d - def.depth / 2;
  out.z1 = d + def.depth / 2;
  return out;
}

/**
 * Writes the player's hitbox.
 * @param {number} lateral
 * @param {number} y feet height
 * @param {number} height hitbox height (1.8 standing, 0.8 sliding)
 * @param {number} d
 * @param {number} width
 * @param {number} depth
 * @param {Box} out
 */
export function playerBox(lateral, y, height, d, width, depth, out) {
  out.x0 = lateral - width / 2;
  out.x1 = lateral + width / 2;
  out.y0 = y;
  out.y1 = y + height;
  out.z0 = d - depth / 2;
  out.z1 = d + depth / 2;
  return out;
}

/**
 * Classifies a contact between the player and an obstacle (§4).
 * - Entering from the side while already alongside (a lane change into it) is glancing.
 * - Entering from the front (or top) is glancing when the overlap on the clipped edge is below
 *   `tolerance`, otherwise it is a head-on hit.
 * @param {Box} prev player box at the previous step
 * @param {Box} swept player box now, extended back along z to cover the whole step
 * @param {Box} obs obstacle box
 * @param {number} tolerance glancing tolerance in metres (0.3)
 * @returns {HitKind}
 */
export function classifyHit(prev, swept, obs, tolerance) {
  if (!boxesOverlap(swept, obs)) return 'none';
  const wasAlongside = overlap1D(prev.z0, prev.z1, obs.z0, obs.z1) > 0;
  const wasLaterallyClear = overlap1D(prev.x0, prev.x1, obs.x0, obs.x1) <= 0;
  if (wasAlongside && wasLaterallyClear) return 'glancing';
  const lateral = overlap1D(swept.x0, swept.x1, obs.x0, obs.x1);
  const vertical = overlap1D(swept.y0, swept.y1, obs.y0, obs.y1);
  return Math.min(lateral, vertical) < tolerance ? 'glancing' : 'headOn';
}

/**
 * True when a sphere at (x, y, z) with `radius` touches the box.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} radius
 * @param {Box} box
 */
export function sphereTouchesBox(x, y, z, radius, box) {
  const cx = Math.max(box.x0, Math.min(x, box.x1));
  const cy = Math.max(box.y0, Math.min(y, box.y1));
  const cz = Math.max(box.z0, Math.min(z, box.z1));
  const dx = x - cx;
  const dy = y - cy;
  const dz = z - cz;
  return dx * dx + dy * dy + dz * dz < radius * radius;
}
