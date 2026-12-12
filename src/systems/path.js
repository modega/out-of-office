/**
 * Straight-leg path geometry. Pure: no three.js.
 * Directions are cardinal: 0 = -Z (north), 1 = +X, 2 = +Z, 3 = -X. Right of forward f is (-f.z, f.x).
 */

export const DIR_X = [0, 1, 0, -1];
export const DIR_Z = [-1, 0, 1, 0];

/**
 * @param {number} dir
 * @param {'left' | 'right'} side
 */
export function turnDir(dir, side) {
  return (dir + (side === 'right' ? 1 : 3)) % 4;
}

/**
 * Y rotation that points a model's local -Z along `dir`.
 * @param {number} dir
 */
export function yawForDir(dir) {
  return (-dir * Math.PI) / 2;
}

/** World placement of a straight leg: origin at `startD`, heading `dir`. */
export class LegFrame {
  constructor(ox = 0, oz = 0, dir = 0, startD = 0) {
    this.ox = ox;
    this.oz = oz;
    this.dir = dir;
    this.startD = startD;
  }

  /**
   * @param {number} ox
   * @param {number} oz
   * @param {number} dir
   * @param {number} startD
   */
  set(ox, oz, dir, startD) {
    this.ox = ox;
    this.oz = oz;
    this.dir = dir;
    this.startD = startD;
    return this;
  }

  get fx() {
    return DIR_X[this.dir];
  }

  get fz() {
    return DIR_Z[this.dir];
  }

  get rx() {
    return -DIR_Z[this.dir];
  }

  get rz() {
    return DIR_X[this.dir];
  }

  get yaw() {
    return yawForDir(this.dir);
  }

  /**
   * @param {number} d
   * @param {number} lateral
   */
  x(d, lateral) {
    return this.ox + DIR_X[this.dir] * (d - this.startD) - DIR_Z[this.dir] * lateral;
  }

  /**
   * @param {number} d
   * @param {number} lateral
   */
  z(d, lateral) {
    return this.oz + DIR_Z[this.dir] * (d - this.startD) + DIR_X[this.dir] * lateral;
  }

  /**
   * Floating origin: move the frame with the world.
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    this.ox -= dx;
    this.oz -= dz;
  }
}
