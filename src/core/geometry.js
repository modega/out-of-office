import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * @typedef {object} Part
 * @property {THREE.BufferGeometry} geometry
 * @property {THREE.ColorRepresentation} color
 * @property {[number, number, number]} [position]
 * @property {[number, number, number]} [rotation] Euler XYZ in radians
 * @property {[number, number, number]} [scale]
 */

const _matrix = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

/**
 * Bakes coloured primitives into a single non-indexed geometry with a vertex `color` attribute,
 * so a whole multi-part model is one draw call with a shared flat-shaded material.
 * The input geometries are disposed.
 * @param {Part[]} parts
 * @returns {THREE.BufferGeometry}
 */
export function mergeParts(parts) {
  /** @type {THREE.BufferGeometry[]} */
  const prepared = [];
  for (const part of parts) {
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    const [px, py, pz] = part.position ?? [0, 0, 0];
    const [rx, ry, rz] = part.rotation ?? [0, 0, 0];
    const [sx, sy, sz] = part.scale ?? [1, 1, 1];
    _matrix.compose(
      _pos.set(px, py, pz),
      _quat.setFromEuler(_euler.set(rx, ry, rz)),
      _scale.set(sx, sy, sz),
    );
    g.applyMatrix4(_matrix);
    _color.set(part.color);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    prepared.push(g);
  }
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  for (const part of parts) part.geometry.dispose();
  if (!merged) throw new Error('mergeParts: incompatible geometries');
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

/**
 * Recolours vertices of a geometry by a callback on their position (used for stripes).
 * @param {THREE.BufferGeometry} geometry
 * @param {(x: number, y: number, z: number) => THREE.ColorRepresentation} pick
 */
export function paintVertices(geometry, pick) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  // Colour whole triangles by their centroid so stripes stay crisp with flat shading.
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    _color.set(pick(cx, cy, cz));
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = _color.r;
      colors[(i + k) * 3 + 1] = _color.g;
      colors[(i + k) * 3 + 2] = _color.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
  }
  return g;
}

/**
 * Merges already-coloured geometries (each with a `color` attribute) after transforming them.
 * @param {{ geometry: THREE.BufferGeometry, position?: [number, number, number], rotation?: [number, number, number], scale?: [number, number, number] }[]} items
 */
export function mergeColoured(items) {
  const prepared = items.map((item) => {
    const g = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry.clone();
    const [px, py, pz] = item.position ?? [0, 0, 0];
    const [rx, ry, rz] = item.rotation ?? [0, 0, 0];
    const [sx, sy, sz] = item.scale ?? [1, 1, 1];
    _matrix.compose(
      _pos.set(px, py, pz),
      _quat.setFromEuler(_euler.set(rx, ry, rz)),
      _scale.set(sx, sy, sz),
    );
    g.applyMatrix4(_matrix);
    return g;
  });
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  for (const item of items) item.geometry.dispose();
  if (!merged) throw new Error('mergeColoured: incompatible geometries');
  merged.computeBoundingSphere();
  return merged;
}

/** @param {number} w @param {number} h @param {number} d */
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
/** @param {number} rTop @param {number} rBottom @param {number} h @param {number} [seg] */
export const cyl = (rTop, rBottom, h, seg = 8) => new THREE.CylinderGeometry(rTop, rBottom, h, seg);
/** @param {number} r @param {number} h @param {number} [seg] */
export const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);
/** @param {number} r @param {number} [detail] */
export const ico = (r, detail = 0) => new THREE.IcosahedronGeometry(r, detail);
/** @param {number} r @param {number} [detail] */
export const dodeca = (r, detail = 0) => new THREE.DodecahedronGeometry(r, detail);
/** @param {number} r @param {number} tube @param {number} [radial] @param {number} [tubular] */
export const torus = (r, tube, radial = 6, tubular = 16) =>
  new THREE.TorusGeometry(r, tube, radial, tubular);
