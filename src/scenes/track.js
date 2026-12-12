import { DECK_HALF_WIDTH, JUNCTION_HALF, SEGMENT_LENGTH } from '../entities/boardwalk.js';
import { junctionAllows } from '../systems/generator.js';
import { LegFrame, turnDir } from '../systems/path.js';
import { laneOffset } from '../systems/player.js';
import { createRng } from '../systems/rng.js';

/** @typedef {import('../systems/generator.js').Leg} Leg */
/** @typedef {import('../systems/generator.js').Generator} Generator */
/** @typedef {import('../systems/generator.js').JunctionType} JunctionType */
/** @typedef {import('../entities/decorations.js').DecoRecord} DecoRecord */
/** @typedef {'main' | 'left' | 'right'} Branch */

/** Content is spawned this far ahead of Gary (fog hides the pop-in). */
export const VIEW_AHEAD = 200;
/** Content is kept this far behind Gary (visible while the camera swings at turns). */
export const KEEP_BEHIND = 28;
/** Gary's feet height once he has fallen into the sea. */
export const WATER_FLOOR = -1.45;
export { DECK_HALF_WIDTH, JUNCTION_HALF };

/**
 * One leg placed in the world. For a T-split both branches get an instance with the same leg
 * data until Gary commits to one.
 */
export class LegInstance {
  /**
   * @param {Leg} leg
   * @param {LegFrame} frame
   * @param {Branch} branch
   * @param {DecoRecord[]} decorations
   */
  constructor(leg, frame, branch, decorations) {
    this.leg = leg;
    this.frame = frame;
    this.branch = branch;
    this.decorations = decorations;
    this.segStart = leg.index === 0 ? -70 : leg.startD + JUNCTION_HALF;
    const segEnd = leg.junctionD - JUNCTION_HALF;
    this.segCount = Math.max(1, Math.ceil((segEnd - this.segStart) / SEGMENT_LENGTH));
    this.segLength = (segEnd - this.segStart) / this.segCount;
    this.segNext = 0;
    this.junctionBuilt = false;
    this.obstacleNext = 0;
    this.coinNext = 0;
    this.powerupNext = 0;
    this.decoNext = 0;
  }
}

/**
 * Streams the generated legs into the pooled world around Gary: spawns content inside the view
 * window, reveals both branches of the upcoming junction, releases what falls behind, and moves
 * everything for floating-origin shifts.
 */
export class Track {
  /**
   * @param {object} systems
   * @param {import('../entities/boardwalk.js').Boardwalk} systems.boardwalk
   * @param {import('../entities/obstacles.js').Obstacles} systems.obstacles
   * @param {import('../entities/coins.js').Coins} systems.coins
   * @param {import('../entities/pickups.js').Pickups} systems.pickups
   * @param {import('../entities/decorations.js').Decorations} systems.decorations
   * @param {import('../core/tuning.js').Tuning} tuning
   */
  constructor(systems, tuning) {
    this.systems = systems;
    this.tuning = tuning;
    /** @type {Generator | null} */
    this.generator = null;
    this.seed = 0;
    /** @type {LegInstance | null} */
    this.currentLeg = null;
    /** @type {LegInstance | null} */
    this.previous = null;
    /** @type {LegInstance[]} */
    this.branches = [];
  }

  get current() {
    return /** @type {LegInstance} */ (this.currentLeg);
  }

  /**
   * @param {Generator} generator
   * @param {number} seed
   */
  reset(generator, seed) {
    this.clear();
    this.generator = generator;
    this.seed = seed;
    this.currentLeg = this.createInstance(generator.nextLeg(), new LegFrame(0, 0, 0, 0), 'main');
    this.previous = null;
    this.branches.length = 0;
  }

  clear() {
    const s = this.systems;
    s.boardwalk.clear();
    s.obstacles.clear();
    s.coins.clear();
    s.pickups.clear();
    s.decorations.clear();
  }

  /**
   * @param {Leg} leg
   * @param {LegFrame} frame
   * @param {Branch} branch
   */
  createInstance(leg, frame, branch) {
    const branchCode = branch === 'main' ? 0 : branch === 'left' ? 1 : 2;
    const rng = createRng(
      (this.seed ^ Math.imul(leg.index + 1, 0x9e3779b1) ^ (branchCode * 0x85ebca6b)) >>> 0,
    );
    const decorations = this.systems.decorations.planLeg(
      leg.startD,
      leg.junctionD,
      leg.index === 0,
      rng,
    );
    return new LegInstance(leg, frame, branch, decorations);
  }

  /**
   * @param {number} playerD
   * @param {number} [keepBehind]
   */
  update(playerD, keepBehind = KEEP_BEHIND) {
    const ahead = playerD + VIEW_AHEAD;
    const current = this.current;
    this.fill(current, ahead);
    if (this.branches.length === 0 && ahead > current.leg.junctionD - 5 && this.generator) {
      const next = this.generator.nextLeg();
      const f = current.frame;
      const j = current.leg.junctionD;
      for (const side of /** @type {const} */ (['left', 'right'])) {
        if (!junctionAllows(current.leg.junction, side)) continue;
        const frame = new LegFrame(f.x(j, 0), f.z(j, 0), turnDir(f.dir, side), j);
        this.branches.push(this.createInstance(next, frame, side));
      }
    }
    for (let i = 0; i < this.branches.length; i++) this.fill(this.branches[i], ahead);

    const minD = playerD - keepBehind;
    const s = this.systems;
    s.boardwalk.despawnBehind(minD);
    s.obstacles.despawnBehind(minD);
    s.coins.despawnBehind(minD);
    s.pickups.despawnBehind(minD);
    s.decorations.despawnBehind(minD);
  }

  /**
   * @param {LegInstance} inst
   * @param {number} ahead
   */
  fill(inst, ahead) {
    const s = this.systems;
    const leg = inst.leg;
    const laneWidth = this.tuning.laneWidth;
    while (inst.segNext < inst.segCount) {
      const d0 = inst.segStart + inst.segNext * inst.segLength;
      if (d0 > ahead) break;
      s.boardwalk.spawnSegment(inst, d0, inst.segLength);
      inst.segNext++;
    }
    if (!inst.junctionBuilt && leg.junctionD - 40 < ahead) {
      s.boardwalk.spawnJunction(inst, leg.junctionD, leg.junction);
      inst.junctionBuilt = true;
    }
    while (inst.obstacleNext < leg.obstacles.length && leg.obstacles[inst.obstacleNext].d < ahead) {
      const o = leg.obstacles[inst.obstacleNext++];
      s.obstacles.spawn(inst, o.type, o.d, o.lane, laneOffset(o.lane, laneWidth));
    }
    while (inst.coinNext < leg.coins.length && leg.coins[inst.coinNext].d < ahead) {
      const c = leg.coins[inst.coinNext++];
      s.coins.spawn(inst, c.d, c.lane, laneOffset(c.lane, laneWidth), c.y);
    }
    while (inst.powerupNext < leg.powerups.length && leg.powerups[inst.powerupNext].d < ahead) {
      const p = leg.powerups[inst.powerupNext++];
      s.pickups.spawn(inst, p.type, p.d, p.lane, laneOffset(p.lane, laneWidth), p.y);
    }
    while (
      inst.decoNext < inst.decorations.length &&
      inst.decorations[inst.decoNext].d < ahead + 15
    ) {
      s.decorations.spawn(inst, inst.decorations[inst.decoNext++]);
    }
  }

  /**
   * Commits to a branch at the junction centre and releases the other one.
   * @param {'left' | 'right'} side
   * @returns {LegInstance | null}
   */
  commitTurn(side) {
    const target = this.branches.find((b) => b.branch === side);
    if (!target) return null;
    for (const branch of this.branches) {
      if (branch !== target) this.despawnInstance(branch);
    }
    this.previous = this.currentLeg;
    this.currentLeg = target;
    this.branches.length = 0;
    return target;
  }

  /** @param {LegInstance} inst */
  despawnInstance(inst) {
    const s = this.systems;
    s.boardwalk.despawnLeg(inst);
    s.obstacles.despawnLeg(inst);
    s.coins.despawnLeg(inst);
    s.pickups.despawnLeg(inst);
    s.decorations.despawnLeg(inst);
  }

  /**
   * Frame to place something at track distance `d` (the wife may still be on the previous leg).
   * @param {number} d
   */
  frameAt(d) {
    if (this.previous && d < this.current.frame.startD) return this.previous.frame;
    return this.current.frame;
  }

  /**
   * Debug: changes the upcoming junction if it is not built yet, otherwise the next generated one.
   * @param {JunctionType} type
   */
  forceJunction(type) {
    const current = this.current;
    if (!current.junctionBuilt && this.branches.length === 0) current.leg.junction = type;
    else this.generator?.forceNextJunction(type);
  }

  /**
   * @param {number} dx
   * @param {number} dz
   */
  shift(dx, dz) {
    this.currentLeg?.frame.shift(dx, dz);
    this.previous?.frame.shift(dx, dz);
    for (const branch of this.branches) branch.frame.shift(dx, dz);
    const s = this.systems;
    s.boardwalk.shift(dx, dz);
    s.obstacles.shift(dx, dz);
    s.coins.shift(dx, dz);
    s.pickups.shift(dx, dz);
    s.decorations.shift(dx, dz);
  }

  flush() {
    this.systems.boardwalk.flush();
    this.systems.decorations.flush();
  }
}
