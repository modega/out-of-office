import * as THREE from 'three';
import { createBox, obstacleBox, playerBox } from '../systems/collision.js';
import { playerHeight } from '../systems/player.js';

const MAX_BOXES = 64;
const VERTS_PER_BOX = 24;

/**
 * Dev-only wireframe overlay of the player hitbox and nearby obstacle colliders.
 */
export class HitboxOverlay {
  /** @param {THREE.Object3D} parent */
  constructor(parent) {
    this.positions = new Float32Array(MAX_BOXES * VERTS_PER_BOX * 3);
    const geometry = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(this.positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', attr);
    this.lines = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({ color: 0xff00ff, depthTest: false, transparent: true }),
    );
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 999;
    this.lines.visible = false;
    parent.add(this.lines);
    this.count = 0;
    this.box = createBox();
  }

  /** @param {import('../scenes/runScene.js').RunScene} scene */
  update(scene) {
    this.count = 0;
    const t = scene.tuning;
    const p = scene.player;
    const frame = scene.track.current.frame;
    playerBox(
      p.lateral,
      p.y,
      playerHeight(p, t),
      scene.run.d,
      t.playerWidth,
      t.playerDepth,
      this.box,
    );
    this.add(frame, this.box);
    for (const o of scene.obstacles.active) {
      if (o.leg !== scene.track.current || Math.abs(o.d - scene.run.d) > 80) continue;
      obstacleBox(o.def, o.d, o.laneX, this.box);
      this.add(frame, this.box);
    }
    const geometry = this.lines.geometry;
    geometry.setDrawRange(0, this.count * VERTS_PER_BOX);
    geometry.attributes.position.needsUpdate = true;
    this.lines.visible = true;
  }

  hide() {
    this.lines.visible = false;
  }

  /**
   * @param {import('../systems/path.js').LegFrame} frame
   * @param {import('../systems/collision.js').Box} b
   */
  add(frame, b) {
    if (this.count >= MAX_BOXES) return;
    const xs = [frame.x(b.z0, b.x0), frame.x(b.z1, b.x1)];
    const zs = [frame.z(b.z0, b.x0), frame.z(b.z1, b.x1)];
    const x0 = Math.min(xs[0], xs[1]);
    const x1 = Math.max(xs[0], xs[1]);
    const z0 = Math.min(zs[0], zs[1]);
    const z1 = Math.max(zs[0], zs[1]);
    const c = [
      [x0, b.y0, z0],
      [x1, b.y0, z0],
      [x1, b.y0, z1],
      [x0, b.y0, z1],
      [x0, b.y1, z0],
      [x1, b.y1, z0],
      [x1, b.y1, z1],
      [x0, b.y1, z1],
    ];
    const edges = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
    let o = this.count * VERTS_PER_BOX * 3;
    for (const i of edges) {
      this.positions[o++] = c[i][0];
      this.positions[o++] = c[i][1];
      this.positions[o++] = c[i][2];
    }
    this.count++;
  }

  dispose() {
    this.lines.removeFromParent();
    this.lines.geometry.dispose();
    /** @type {THREE.Material} */ (this.lines.material).dispose();
  }
}
