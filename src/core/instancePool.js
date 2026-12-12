import * as THREE from 'three';

/**
 * A pooled placement record: one instance of an `InstancedMesh`.
 * @typedef {object} Placed
 * @property {number} slot current instance index, -1 when not spawned
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} yaw
 * @property {number} sx
 * @property {number} sy
 * @property {number} sz
 */

/** @returns {Placed} */
export function createPlaced() {
  return { slot: -1, x: 0, y: 0, z: 0, yaw: 0, sx: 1, sy: 1, sz: 1 };
}

/**
 * Fixed-capacity pool over an `InstancedMesh`, with a free-list of owner records so spawning
 * and despawning never allocate. Active instances stay dense in `[0, count)` (swap-remove), and
 * the mesh is hidden while empty so it costs no draw call.
 * @template {Placed} T
 */
export class InstancePool {
  /**
   * @param {THREE.InstancedMesh} mesh created with the pool capacity as its count
   * @param {() => T} factory
   */
  constructor(mesh, factory) {
    this.mesh = mesh;
    this.capacity = mesh.count;
    /** @type {(T | null)[]} */
    this.owners = new Array(this.capacity).fill(null);
    /** @type {T[]} */
    this.free = [];
    for (let i = 0; i < this.capacity; i++) this.free.push(factory());
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dirty = false;
  }

  get count() {
    return this.mesh.count;
  }

  /**
   * @param {number} i
   * @returns {T}
   */
  at(i) {
    return /** @type {T} */ (this.owners[i]);
  }

  /** @returns {T | null} null when the pool is full */
  spawn() {
    const owner = this.free.pop();
    if (!owner) return null;
    const slot = this.mesh.count++;
    this.owners[slot] = owner;
    owner.slot = slot;
    this.mesh.visible = true;
    return owner;
  }

  /** @param {T} owner */
  despawn(owner) {
    const slot = owner.slot;
    if (slot < 0) return;
    const last = this.mesh.count - 1;
    if (slot !== last) {
      this.mesh.instanceMatrix.array.copyWithin(slot * 16, last * 16, last * 16 + 16);
      const colors = this.mesh.instanceColor;
      if (colors) colors.array.copyWithin(slot * 3, last * 3, last * 3 + 3);
      const moved = /** @type {T} */ (this.owners[last]);
      this.owners[slot] = moved;
      moved.slot = slot;
    }
    this.owners[last] = null;
    owner.slot = -1;
    this.mesh.count = last;
    this.mesh.visible = last > 0;
    this.free.push(owner);
    this.dirty = true;
  }

  clear() {
    while (this.mesh.count > 0) this.despawn(this.at(this.mesh.count - 1));
  }

  /**
   * Writes the owner's placement (translation, rotation about Y, scale) into its instance.
   * @param {T} o
   */
  write(o) {
    const c = Math.cos(o.yaw);
    const s = Math.sin(o.yaw);
    const e = this.mesh.instanceMatrix.array;
    const i = o.slot * 16;
    e[i] = c * o.sx;
    e[i + 1] = 0;
    e[i + 2] = -s * o.sx;
    e[i + 3] = 0;
    e[i + 4] = 0;
    e[i + 5] = o.sy;
    e[i + 6] = 0;
    e[i + 7] = 0;
    e[i + 8] = s * o.sz;
    e[i + 9] = 0;
    e[i + 10] = c * o.sz;
    e[i + 11] = 0;
    e[i + 12] = o.x;
    e[i + 13] = o.y;
    e[i + 14] = o.z;
    e[i + 15] = 1;
    this.dirty = true;
  }

  /**
   * @param {T} o
   * @param {THREE.Color} color
   */
  writeColor(o, color) {
    this.mesh.setColorAt(o.slot, color);
    this.dirty = true;
  }

  /**
   * Floating origin: moves every active instance by (-dx, -dz).
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    for (let i = 0; i < this.mesh.count; i++) {
      const o = this.at(i);
      o.x -= dx;
      o.z -= dz;
      this.write(o);
    }
  }

  /**
   * Uploads the instance buffers when something changed. A full upload is used on purpose: three
   * clears `updateRanges` after each upload (dropping the array's storage), so ranges would
   * allocate every frame, while these buffers are only a few tens of KB.
   */
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    if (this.mesh.count === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    const colors = this.mesh.instanceColor;
    if (colors) colors.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

/**
 * @param {THREE.BufferGeometry} geometry
 * @param {THREE.Material} material
 * @param {number} capacity
 * @param {{ castShadow?: boolean, receiveShadow?: boolean, colors?: boolean }} [opts]
 */
export function createInstancedMesh(geometry, material, capacity, opts = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.castShadow = opts.castShadow ?? false;
  mesh.receiveShadow = opts.receiveShadow ?? false;
  if (opts.colors) {
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  return mesh;
}

/**
 * Convenience: instanced mesh + pool of plain placements, added to `parent`.
 * @param {THREE.Object3D} parent
 * @param {THREE.BufferGeometry} geometry
 * @param {THREE.Material} material
 * @param {number} capacity
 * @param {{ castShadow?: boolean, receiveShadow?: boolean, colors?: boolean }} [opts]
 * @returns {InstancePool<Placed>}
 */
export function createPlacedPool(parent, geometry, material, capacity, opts) {
  const mesh = createInstancedMesh(geometry, material, capacity, opts);
  parent.add(mesh);
  return new InstancePool(mesh, createPlaced);
}
