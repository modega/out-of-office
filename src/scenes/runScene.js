import * as THREE from 'three';
import { isInTurnWindow, resolveSteer } from '../core/input.js';
import { createMaterials, disposeMaterials } from '../core/renderer.js';
import { Boardwalk, Flames } from '../entities/boardwalk.js';
import { damp } from '../entities/character.js';
import { Coins } from '../entities/coins.js';
import { Decorations } from '../entities/decorations.js';
import { Gary } from '../entities/gary.js';
import { Obstacles } from '../entities/obstacles.js';
import { Particles } from '../entities/particles.js';
import { POWERUP_COLORS, Pickups } from '../entities/pickups.js';
import { Wife } from '../entities/wife.js';
import {
  createBox,
  classifyHit,
  obstacleBox,
  playerBox,
  sphereTouchesBox,
} from '../systems/collision.js';
import {
  COIN_RADIUS,
  POWERUP_RADIUS,
  POWERUP_Y,
  createGenerator,
  junctionAllows,
} from '../systems/generator.js';
import { CAUSE_DOUBLE_STUMBLE, CAUSE_SWIM } from '../systems/obstacleDefs.js';
import {
  EV_JUMP,
  EV_LAND,
  EV_SLIDE,
  bounceBack,
  createPlayer,
  laneOffset,
  playerHeight,
  requestJump,
  requestLaneChange,
  requestSlide,
  resetPlayer,
  stepPlayer,
} from '../systems/player.js';
import {
  POWERUP_TYPES,
  activatePowerup,
  createPowerups,
  isDashing,
  isInvincible,
  isMagnetActive,
  powerupFraction,
  resetPowerups,
  scoreMultiplier,
  speedMultiplier,
  tryAbsorbHit,
  updatePowerups,
} from '../systems/powerups.js';
import { createRng, randomSeed } from '../systems/rng.js';
import {
  addCoin,
  addDistance,
  createScore,
  resetScore,
  scoreBreakdown,
  submitScore,
} from '../systems/scoring.js';
import { baseSpeedAt } from '../systems/speed.js';
import {
  WIFE_FAR_GAP,
  createStumble,
  registerStumble,
  resetStumble,
  stumbleSpeedFactor,
  updateStumble,
  wifeCloseness,
  wifeTargetGap,
} from '../systems/stumble.js';
import { createHudData } from '../ui/ui.js';
import { CameraRig } from './cameraRig.js';
import { Environment, WATER_LEVEL } from './environment.js';
import { JUNCTION_HALF, KEEP_BEHIND, Track, WATER_FLOOR } from './track.js';

/** @typedef {import('../core/tuning.js').Tuning} Tuning */
/** @typedef {import('../state/appStore.js').AppStore} AppStore */
/** @typedef {import('../core/audio.js').AudioEngine} AudioEngine */
/** @typedef {import('../core/input.js').InputController} InputController */
/** @typedef {import('../core/input.js').InputAction} InputAction */
/** @typedef {import('../ui/ui.js').UI} UI */
/** @typedef {import('../systems/powerups.js').PowerupType} PowerupType */
/** @typedef {import('../systems/generator.js').JunctionType} JunctionType */
/** @typedef {import('../systems/scoring.js').ScoreStorage} ScoreStorage */

const ORIGIN_LIMIT = 500;
const ORIGIN_STEP = 200;
const TURN_EASE = 0.25;
const CAUGHT_DURATION = 1.5;
const GRAB_TIME = 0.8;
const WIFE_VISIBLE_GAP = 13;
const TITLE_KEEP_BEHIND = 90;

/** @type {Record<PowerupType, string>} */
const POWERUP_TOAST = {
  magnet: 'Coin magnet!',
  shield: 'Life ring!',
  multiplier: '2× cocktail!',
  dash: 'Coconut dash!',
};

/** @param {number} t */
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);

function createRunState() {
  return {
    seed: 0,
    d: 0,
    prevD: 0,
    speed: 0,
    dashFactor: 1,
    time: 0,
    dayTime: 0,
    /** @type {'left' | 'right' | null} */
    turnQueued: null,
    pastCentre: false,
    offEdge: false,
    cause: '',
    caughtT: 0,
    grabbed: false,
    splashed: false,
    wifeGap: WIFE_FAR_GAP,
    wifeLateral: 0,
    wifeD: -WIFE_FAR_GAP,
    prevWifeD: -WIFE_FAR_GAP,
    wifeY: 0,
    yaw: 0,
    yawFrom: 0,
    yawTo: 0,
    yawT: 1,
    turnOffX: 0,
    turnOffZ: 0,
    camOffX: 0,
    camOffZ: 0,
    turnT: 1,
    turnLean: 0,
    camLateral: 0,
    prevLateral: 0,
    prevY: 0,
    prevH: 1.8,
    ringTimer: 0,
    dustTimer: 0,
    gameoverTime: 0,
    originShifts: 0,
    lastDrawD: 0,
  };
}

/**
 * @typedef {object} RunSceneOptions
 * @property {THREE.WebGLRenderer} renderer
 * @property {AppStore} store
 * @property {AudioEngine} audio
 * @property {InputController} input
 * @property {Tuning} tuning
 * @property {number | null} seedParam
 * @property {ScoreStorage | null} storage
 */

/**
 * The island run: world, entities, the fixed-step simulation and per-frame presentation.
 */
export class RunScene {
  /** @param {RunSceneOptions} opts */
  constructor(opts) {
    this.renderer = opts.renderer;
    this.store = opts.store;
    this.audio = opts.audio;
    this.input = opts.input;
    this.tuning = opts.tuning;
    this.seedParam = opts.seedParam;
    this.storage = opts.storage;
    /** @type {UI | null} */
    this.ui = null;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 420);
    this.materials = createMaterials();
    this.environment = new Environment(this.scene);
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.flames = new Flames(this.world, this.materials.glow);
    this.boardwalk = new Boardwalk(this.world, this.materials, this.flames);
    this.obstacles = new Obstacles(this.world, this.materials, this.flames);
    this.coins = new Coins(this.world, this.materials);
    this.pickups = new Pickups(this.world, this.materials);
    this.decorations = new Decorations(this.world, this.materials);
    this.particles = new Particles(this.world, this.materials.particle);
    this.gary = new Gary(this.materials.character, this.materials.characterDepth);
    this.wife = new Wife(this.materials.character, this.materials.characterDepth);
    this.scene.add(this.gary.root, this.wife.root);
    this.track = new Track(
      {
        boardwalk: this.boardwalk,
        obstacles: this.obstacles,
        coins: this.coins,
        pickups: this.pickups,
        decorations: this.decorations,
      },
      this.tuning,
    );
    this.rig = new CameraRig(this.camera);

    this.player = createPlayer();
    this.powerups = createPowerups();
    this.stumble = createStumble();
    this.score = createScore();
    this.run = createRunState();
    this.gameRng = createRng(1);
    this.seed = 0;
    this.animTime = 0;
    this.coinBump = false;

    this.visPrev = new THREE.Vector3();
    this.visCur = new THREE.Vector3();
    this.vis = new THREE.Vector3();
    this.anchorPrev = new THREE.Vector3();
    this.anchorCur = new THREE.Vector3();
    this.anchor = new THREE.Vector3();
    this.prevBox = createBox();
    this.curBox = createBox();
    this.obsBox = createBox();
    this.pickBox = createBox();
    this.hud = createHudData();
    /** @type {import('../entities/gary.js').GaryAnimState} */
    this.garyState = {
      dt: 0,
      time: 0,
      distanceDelta: 0,
      speed: 0,
      mode: 'title',
      airborne: false,
      vy: 0,
      sliding: false,
      stumble: 0,
      lean: 0,
      magnet: false,
      shield: false,
      hidden: false,
    };
    /** @type {import('../entities/wife.js').WifeAnimState} */
    this.wifeState = { dt: 0, time: 0, distanceDelta: 0, speed: 0, mode: 'run', ring: 0 };
    this.info = { calls: 0, triangles: 0 };
    this.debug = { godMode: false, showHitboxes: false };
    /** @type {{ afterFrame: () => void } | null} */
    this.debugHooks = null;

    this.unsubscribe = this.store.subscribe((s, prev) => {
      if (s.muted !== prev.muted) this.audio.setMuted(s.muted);
      if (s.phase === prev.phase) return;
      if (s.phase === 'running' && prev.phase === 'title') this.rig.setMode('follow');
      if (s.phase === 'paused') this.audio.setPaused(true);
      if (prev.phase === 'paused') this.audio.setPaused(false);
    });

    this.resetRun('title');
  }

  /** @param {UI} ui */
  attachUI(ui) {
    this.ui = ui;
  }

  /** @param {'title' | 'running'} mode */
  resetRun(mode) {
    const seed = this.seedParam ?? randomSeed();
    this.seed = seed;
    this.gameRng = createRng((seed ^ 0x51ed270b) >>> 0);
    resetPlayer(this.player);
    resetPowerups(this.powerups);
    resetStumble(this.stumble);
    resetScore(this.score);
    Object.assign(this.run, createRunState());
    this.run.seed = seed;
    this.particles.clear();
    this.track.reset(createGenerator(seed, this.tuning), seed);
    this.track.update(0, mode === 'title' ? TITLE_KEEP_BEHIND : KEEP_BEHIND);
    this.gary.reset();
    this.wife.reset();
    this.storeVisual();
    this.storeVisual();
    this.rig.snap(0);
    this.rig.setMode(mode === 'title' ? 'title' : 'follow');
    if (mode === 'running') this.rig.titleBlend = 1;
    this.input.clear();
  }

  restart() {
    if (this.store.getState().phase !== 'gameover') return;
    this.resetRun('running');
    this.store.getState().dispatch('restart');
  }

  autoPause() {
    if (this.store.getState().phase === 'running') this.store.getState().dispatch('pause');
  }

  /**
   * Called once per frame before the fixed steps: input and phase changes.
   * @param {number} dt
   */
  beginFrame(dt) {
    const state = this.store.getState();
    const phase = state.phase;
    if (phase === 'gameover') this.run.gameoverTime += dt;
    let action = this.input.shift();
    while (action !== null) {
      if (action === 'mute') state.toggleMute();
      else if (phase === 'running') this.handleRunAction(action);
      else if (phase === 'paused' && action === 'pause') state.dispatch('resume');
      action = this.input.shift();
    }
    if (phase === 'title' && this.input.anyPress) state.dispatch('start');
    if (phase === 'gameover' && this.input.confirmPress && this.run.gameoverTime > 0.6)
      this.restart();
    this.input.anyPress = false;
    this.input.confirmPress = false;
  }

  /** @param {InputAction} action */
  handleRunAction(action) {
    const t = this.tuning;
    switch (action) {
      case 'jump':
        requestJump(this.player, t);
        break;
      case 'slide':
        requestSlide(this.player, t);
        break;
      case 'left':
      case 'right':
        this.steer(action);
        break;
      case 'pause':
        this.store.getState().dispatch('pause');
        break;
      default:
        break;
    }
  }

  /** @param {'left' | 'right'} dir */
  steer(dir) {
    const run = this.run;
    const leg = this.track.current.leg;
    const inWindow =
      !run.pastCentre &&
      isInTurnWindow(leg.junctionD - run.d, run.speed, this.tuning.turnWindowTime);
    const mode = resolveSteer(dir, {
      inWindow,
      allowLeft: junctionAllows(leg.junction, 'left'),
      allowRight: junctionAllows(leg.junction, 'right'),
    });
    if (mode === 'turn') run.turnQueued = dir;
    else requestLaneChange(this.player, dir === 'left' ? -1 : 1);
  }

  /**
   * Fixed-rate simulation step.
   * @param {number} dt
   */
  step(dt) {
    const phase = this.store.getState().phase;
    if (phase === 'running') this.stepRunning(dt);
    else if (phase === 'caught') this.stepCaught(dt);
  }

  /** @param {number} dt */
  stepRunning(dt) {
    const t = this.tuning;
    const run = this.run;
    const p = this.player;
    run.time += dt;
    run.dayTime += dt;
    run.prevD = run.d;
    run.prevLateral = p.lateral;
    run.prevY = p.y;
    run.prevH = playerHeight(p, t);

    const dashTarget = speedMultiplier(this.powerups, t);
    run.dashFactor += (dashTarget - run.dashFactor) * damp(dashTarget > run.dashFactor ? 8 : 3, dt);
    run.speed = baseSpeedAt(run.d, t) * stumbleSpeedFactor(this.stumble, t) * run.dashFactor;
    const distance = run.speed * dt;
    run.d += distance;
    addDistance(this.score, distance, scoreMultiplier(this.powerups));

    const leg = this.track.current.leg;
    if (!run.pastCentre && run.prevD < leg.junctionD && run.d >= leg.junctionD) {
      let side = run.turnQueued;
      if (!side && (isDashing(this.powerups) || this.debug.godMode))
        side = this.autoTurnSide(leg.junction);
      if (side && junctionAllows(leg.junction, side)) this.executeTurn(side);
      else run.pastCentre = true;
    }

    const offDeck = run.pastCentre && run.d > this.track.current.leg.junctionD + JUNCTION_HALF;
    stepPlayer(p, dt, t, offDeck ? WATER_FLOOR : 0);
    this.advanceTurnEase(dt);
    run.camLateral += (p.lateral * 0.6 - run.camLateral) * damp(8, dt);

    if (offDeck) {
      run.offEdge = true;
      this.storeVisual();
      this.fail(CAUSE_SWIM);
      return;
    }

    this.updatePickBox();
    if (!this.debug.godMode && !isInvincible(this.powerups) && this.checkCollisions()) {
      this.storeVisual();
      return;
    }
    this.collectCoins(dt);
    this.collectPickups();
    updatePowerups(this.powerups, dt, t);
    updateStumble(this.stumble, dt);
    this.updateWife(dt, wifeTargetGap(this.stumble), 3.5, 0.45);
    this.storeVisual();
    this.handlePlayerEvents(dt);
    this.track.update(run.d);
    this.maybeShiftOrigin();
  }

  /** @param {number} dt */
  advanceTurnEase(dt) {
    const run = this.run;
    if (run.turnT < 1) run.turnT = Math.min(1, run.turnT + dt / TURN_EASE);
    if (run.yawT < 1) {
      run.yawT = Math.min(1, run.yawT + dt / TURN_EASE);
      run.yaw = run.yawFrom + (run.yawTo - run.yawFrom) * easeOut(run.yawT);
    }
  }

  /** @param {JunctionType} type */
  autoTurnSide(type) {
    if (type === 'L') return 'left';
    if (type === 'R') return 'right';
    return this.gameRng.chance(0.5) ? 'left' : 'right';
  }

  /** @param {'left' | 'right'} side */
  executeTurn(side) {
    const run = this.run;
    const p = this.player;
    const old = this.track.current.frame;
    const gx = old.x(run.d, p.lateral);
    const gz = old.z(run.d, p.lateral);
    const cx = old.x(run.d, run.camLateral);
    const cz = old.z(run.d, run.camLateral);
    const next = this.track.commitTurn(side);
    if (!next) return;
    const f = next.frame;
    run.turnOffX = gx - f.x(run.d, p.lateral);
    run.turnOffZ = gz - f.z(run.d, p.lateral);
    run.camOffX = cx - f.x(run.d, run.camLateral);
    run.camOffZ = cz - f.z(run.d, run.camLateral);
    run.turnT = 0;
    const delta = side === 'right' ? -Math.PI / 2 : Math.PI / 2;
    run.yawFrom = run.yaw;
    run.yawTo += delta;
    run.yawT = 0;
    this.rig.beginTurn(this.rig.turnTo + delta);
    run.turnQueued = null;
    run.pastCentre = false;
    run.turnLean = side === 'right' ? -0.35 : 0.35;
    this.audio.play('turn');
  }

  updatePickBox() {
    const t = this.tuning;
    const p = this.player;
    const run = this.run;
    const box = playerBox(
      p.lateral,
      p.y,
      playerHeight(p, t),
      run.d,
      t.playerWidth + 0.7,
      t.playerDepth + 0.6,
      this.pickBox,
    );
    box.z0 = Math.min(box.z0, run.prevD - (t.playerDepth + 0.6) / 2);
    box.y0 -= 0.2;
    box.y1 += 0.25;
  }

  /** @returns {boolean} true when the run ended */
  checkCollisions() {
    const t = this.tuning;
    const run = this.run;
    const p = this.player;
    const prev = playerBox(
      run.prevLateral,
      run.prevY,
      run.prevH,
      run.prevD,
      t.playerWidth,
      t.playerDepth,
      this.prevBox,
    );
    const swept = playerBox(
      p.lateral,
      p.y,
      playerHeight(p, t),
      run.d,
      t.playerWidth,
      t.playerDepth,
      this.curBox,
    );
    swept.z0 = Math.min(swept.z0, prev.z0);
    const current = this.track.current;
    const list = this.obstacles.active;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.hit || o.leg !== current || Math.abs(o.d - run.d) > 6) continue;
      obstacleBox(o.def, o.d, o.laneX, this.obsBox);
      const kind = classifyHit(prev, swept, this.obsBox, t.glancingTolerance);
      if (kind === 'none') continue;
      o.hit = true;
      if (tryAbsorbHit(this.powerups, t)) {
        this.onShieldAbsorb();
        return false;
      }
      if (kind === 'headOn') {
        this.fail(o.def.cause);
        return true;
      }
      if (registerStumble(this.stumble, t) === 'caught') {
        this.fail(CAUSE_DOUBLE_STUMBLE);
        return true;
      }
      bounceBack(p);
      this.onStumble();
    }
    return false;
  }

  onShieldAbsorb() {
    const v = this.visCur;
    this.particles.emit(v.x, 1, v.z, 18, 0xffffff, SHIELD_POP);
    this.particles.emit(v.x, 1, v.z, 12, 0xe8283c, SHIELD_POP);
    this.audio.play('shield');
    this.rig.shake(0.3);
    this.ui?.toast('Saved by the life ring!');
  }

  onStumble() {
    const v = this.visCur;
    this.particles.puff(v.x, 0, v.z, 14);
    this.audio.play('stumble');
    this.audio.play('ring');
    this.rig.shake(0.55);
    this.run.ringTimer = 1.4;
    this.ui?.toast('Whoa!');
  }

  /** @param {number} dt */
  collectCoins(dt) {
    const t = this.tuning;
    const run = this.run;
    const p = this.player;
    const box = this.pickBox;
    const magnet = isMagnetActive(this.powerups);
    const r2 = t.magnetRadius * t.magnetRadius;
    const cy = p.y + playerHeight(p, t) * 0.5;
    const pool = this.coins.pool;
    const current = this.track.current;
    const multiplier = scoreMultiplier(this.powerups);
    for (let i = pool.count - 1; i >= 0; i--) {
      const c = pool.at(i);
      if (c.leg !== current) continue;
      if (magnet && !c.attracted) {
        const dd = c.d - run.d;
        const dl = c.lateral - p.lateral;
        const dy = c.trackY - cy;
        if (dd > -2 && dd * dd + dl * dl + dy * dy < r2) c.attracted = true;
      }
      if (c.attracted) {
        const dd = run.d + 0.3 - c.d;
        const dl = p.lateral - c.lateral;
        const dy = cy - c.trackY;
        const dist = Math.sqrt(dd * dd + dl * dl + dy * dy);
        const move = (run.speed + 22) * dt;
        const k = dist <= move ? 1 : move / dist;
        c.d += dd * k;
        c.lateral += dl * k;
        c.trackY += dy * k;
      }
      if (sphereTouchesBox(c.lateral, c.trackY, c.d, COIN_RADIUS, box)) {
        addCoin(this.score, multiplier, t.coinValue);
        this.particles.sparkle(c.x, c.y, c.z, 0xffd23f, 6);
        this.audio.play('coin');
        this.coins.release(c);
        this.coinBump = true;
      }
    }
  }

  collectPickups() {
    const t = this.tuning;
    const current = this.track.current;
    for (let n = 0; n < POWERUP_TYPES.length; n++) {
      const pool = this.pickups.pools[POWERUP_TYPES[n]];
      for (let i = pool.count - 1; i >= 0; i--) {
        const pk = pool.at(i);
        if (pk.leg !== current) continue;
        if (!sphereTouchesBox(pk.lateral, pk.trackY, pk.d, POWERUP_RADIUS, this.pickBox)) continue;
        activatePowerup(this.powerups, pk.type, t);
        this.particles.sparkle(pk.x, pk.y, pk.z, POWERUP_COLORS[pk.type], 18);
        this.audio.play('powerup');
        this.ui?.toast(POWERUP_TOAST[pk.type]);
        this.pickups.release(pk);
      }
    }
  }

  /**
   * @param {number} dt
   * @param {number} targetGap
   * @param {number} approachRate
   * @param {number} retreatRate
   */
  updateWife(dt, targetGap, approachRate, retreatRate) {
    const run = this.run;
    const rate = targetGap < run.wifeGap ? approachRate : retreatRate;
    run.wifeGap += (targetGap - run.wifeGap) * damp(rate, dt);
    run.wifeLateral += (this.player.lateral - run.wifeLateral) * damp(4, dt);
    run.prevWifeD = run.wifeD;
    run.wifeD = run.d - run.wifeGap;
    if (this.stumble.window > 0) {
      run.ringTimer -= dt;
      if (run.ringTimer <= 0) {
        run.ringTimer = 1.4;
        this.audio.play('ring');
      }
    }
  }

  /** @param {number} dt */
  handlePlayerEvents(dt) {
    const p = this.player;
    const v = this.visCur;
    const ev = p.events;
    p.events = 0;
    if (ev & EV_JUMP) {
      this.audio.play('jump');
      this.particles.puff(v.x, 0, v.z, 5);
    }
    if (ev & EV_LAND) {
      this.particles.puff(v.x, 0, v.z, 8);
      this.rig.shake(0.14);
      this.audio.play('land');
    }
    if (ev & EV_SLIDE) {
      this.audio.play('slide');
      this.particles.puff(v.x, 0, v.z, 10);
    }
    const run = this.run;
    run.dustTimer -= dt;
    if (!p.airborne && run.dustTimer <= 0) {
      const dashing = isDashing(this.powerups);
      run.dustTimer = dashing ? 0.03 : p.slideTimer > 0 ? 0.06 : 0.32;
      this.particles.puff(v.x, 0, v.z, dashing ? 3 : 1);
    }
  }

  /** @param {string} cause */
  fail(cause) {
    if (!this.store.getState().dispatch('fail')) return;
    const run = this.run;
    run.cause = cause;
    run.caughtT = 0;
    run.grabbed = false;
    run.splashed = false;
    run.turnQueued = null;
    this.player.events = 0;
    this.rig.setMode('caught');
    if (cause !== CAUSE_SWIM) {
      const v = this.visCur;
      this.rig.shake(0.7);
      this.audio.play('stumble');
      this.particles.puff(v.x, 0, v.z, 16);
    }
  }

  /** @param {number} dt */
  stepCaught(dt) {
    const run = this.run;
    const p = this.player;
    const t = this.tuning;
    run.caughtT += dt;
    run.prevD = run.d;
    if (run.cause === CAUSE_SWIM) {
      run.speed *= Math.exp(-7 * dt);
      run.d += run.speed * dt;
      stepPlayer(p, dt, t, WATER_FLOOR);
      if (!run.splashed && p.y <= WATER_LEVEL + 0.05) {
        run.splashed = true;
        this.particles.splash(this.visCur.x, WATER_LEVEL, this.visCur.z);
        this.audio.play('splash');
        this.rig.shake(0.4);
      }
    } else {
      run.speed = Math.max(0, run.speed - 70 * dt);
      run.d += run.speed * dt;
      stepPlayer(p, dt, t, 0);
    }
    p.events = 0;
    this.advanceTurnEase(dt);
    this.updateWife(dt, 0.7, 5, 5);
    const leg = this.track.current.leg;
    const wifeInWater = run.pastCentre && run.wifeD > leg.junctionD + JUNCTION_HALF;
    run.wifeY += ((wifeInWater ? WATER_FLOOR : 0) - run.wifeY) * damp(10, dt);
    if (!run.grabbed && run.caughtT >= GRAB_TIME) {
      run.grabbed = true;
      this.audio.play('caught');
      this.rig.shake(0.25);
    }
    this.storeVisual();
    if (run.caughtT >= CAUGHT_DURATION) this.finishRun();
  }

  finishRun() {
    const b = scoreBreakdown(this.score, this.tuning.coinValue);
    const { best, isRecord } = submitScore(this.storage, b.total);
    const state = this.store.getState();
    state.setResult({
      cause: this.run.cause,
      metres: b.metres,
      coins: b.coins,
      coinCount: this.score.coins,
      bonus: b.bonus,
      total: b.total,
      best,
      isRecord,
    });
    this.run.gameoverTime = 0;
    state.dispatch('caughtDone');
  }

  storeVisual() {
    const run = this.run;
    const p = this.player;
    const f = this.track.current.frame;
    const k = run.turnT < 1 ? 1 - easeOut(run.turnT) : 0;
    this.visPrev.copy(this.visCur);
    this.anchorPrev.copy(this.anchorCur);
    this.visCur.set(
      f.x(run.d, p.lateral) + run.turnOffX * k,
      p.y,
      f.z(run.d, p.lateral) + run.turnOffZ * k,
    );
    this.anchorCur.set(
      f.x(run.d, run.camLateral) + run.camOffX * k,
      0,
      f.z(run.d, run.camLateral) + run.camOffZ * k,
    );
  }

  maybeShiftOrigin() {
    const x = this.visCur.x;
    const z = this.visCur.z;
    if (x * x + z * z <= ORIGIN_LIMIT * ORIGIN_LIMIT) return;
    const dx = Math.round(x / ORIGIN_STEP) * ORIGIN_STEP;
    const dz = Math.round(z / ORIGIN_STEP) * ORIGIN_STEP;
    this.track.shift(dx, dz);
    this.particles.shift(dx, dz);
    this.rig.shift(dx, dz);
    for (const v of [this.visPrev, this.visCur, this.anchorPrev, this.anchorCur]) {
      v.x -= dx;
      v.z -= dz;
    }
    this.run.originShifts++;
  }

  /**
   * Per-frame presentation: interpolation, animation, camera, HUD and render.
   * @param {number} dt
   * @param {number} alpha
   */
  frame(dt, alpha) {
    const phase = this.store.getState().phase;
    const wdt = phase === 'paused' ? 0 : dt;
    this.animTime += wdt;
    const time = this.animTime;
    const run = this.run;
    const p = this.player;
    const pu = this.powerups;

    this.vis.lerpVectors(this.visPrev, this.visCur, alpha);
    this.anchor.lerpVectors(this.anchorPrev, this.anchorCur, alpha);
    run.turnLean *= Math.exp(-5 * wdt);

    const gs = this.garyState;
    gs.dt = wdt;
    gs.time = time;
    gs.distanceDelta = phase === 'title' ? 0 : Math.max(0, run.d - run.lastDrawD);
    run.lastDrawD = run.d;
    gs.speed = run.speed;
    gs.mode =
      phase === 'title'
        ? 'title'
        : phase === 'caught' || phase === 'gameover'
          ? run.cause === CAUSE_SWIM && run.splashed
            ? 'water'
            : 'caught'
          : 'run';
    gs.airborne = p.airborne;
    gs.vy = p.vy;
    gs.sliding = p.slideTimer > 0;
    gs.stumble = this.stumble.wobble > 0 ? this.stumble.wobble / 0.6 : 0;
    const laneGap = laneOffset(p.lane, this.tuning.laneWidth) - p.lateral;
    gs.lean = -Math.max(-0.28, Math.min(0.28, laneGap * 0.16)) + run.turnLean;
    gs.magnet = isMagnetActive(pu);
    gs.shield = pu.shield;
    gs.hidden = pu.invuln > 0 && Math.sin(time * 40) > 0;
    this.gary.root.position.copy(this.vis);
    this.gary.root.rotation.y = run.yaw;
    this.gary.update(gs);

    this.updateWifeVisual(wdt, time, phase);

    this.coins.update(time);
    this.pickups.update(time);
    this.obstacles.update(time);
    this.flames.update(time);
    this.particles.update(wdt);
    this.track.flush();

    this.rig.update(wdt, time, this.anchor, phase === 'title' ? 0 : this.vis.y, isDashing(pu));
    this.environment.update(run.dayTime, this.vis, this.camera, time);

    if (phase !== 'title' && phase !== 'gameover') this.updateHud(phase);
    this.debugHooks?.afterFrame();

    this.renderer.render(this.scene, this.camera);
    this.info.calls = this.renderer.info.render.calls;
    this.info.triangles = this.renderer.info.render.triangles;
  }

  /**
   * @param {number} dt
   * @param {number} time
   * @param {import('../systems/gameState.js').Phase} phase
   */
  updateWifeVisual(dt, time, phase) {
    const run = this.run;
    const ending = phase === 'caught' || phase === 'gameover';
    const visible = phase !== 'title' && (ending || run.wifeGap < WIFE_VISIBLE_GAP);
    this.wife.root.visible = visible;
    if (!visible) return;
    const f = this.track.frameAt(run.wifeD);
    this.wife.root.position.set(
      f.x(run.wifeD, run.wifeLateral),
      run.wifeY,
      f.z(run.wifeD, run.wifeLateral),
    );
    this.wife.root.rotation.y = f.yaw;
    const ws = this.wifeState;
    ws.dt = dt;
    ws.time = time;
    ws.distanceDelta = ending ? dt * 2 : Math.max(0, run.wifeD - run.prevWifeD);
    ws.speed = ending ? 3 : run.speed;
    ws.mode = ending && run.caughtT > GRAB_TIME * 0.7 ? 'grab' : 'run';
    ws.ring = 1;
    this.wife.update(ws);
  }

  /** @param {import('../systems/gameState.js').Phase} phase */
  updateHud(phase) {
    const h = this.hud;
    const run = this.run;
    const s = this.score;
    const t = this.tuning;
    const pu = this.powerups;
    h.metres = Math.floor(s.metres);
    h.coins = s.coins;
    h.score = Math.floor(s.score);
    h.multiplier = scoreMultiplier(pu) > 1;
    for (let i = 0; i < POWERUP_TYPES.length; i++) {
      const type = POWERUP_TYPES[i];
      h.powerups[type] = powerupFraction(pu, type, t);
    }
    h.wife = wifeCloseness(run.wifeGap);
    const leg = this.track.current.leg;
    h.turnVisible =
      phase === 'running' &&
      !run.pastCentre &&
      isInTurnWindow(leg.junctionD - run.d, run.speed, t.turnWindowTime);
    h.turnLeft = junctionAllows(leg.junction, 'left');
    h.turnRight = junctionAllows(leg.junction, 'right');
    h.turnQueued = run.turnQueued;
    if (this.ui) {
      this.ui.updateHud(h);
      if (this.coinBump) this.ui.bumpCoins();
    }
    this.coinBump = false;
  }

  /** @param {number} width @param {number} height */
  resize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Debug: spawns a power-up 20 m ahead in Gary's lane (or activates it near a junction).
   * @param {PowerupType} type
   */
  debugSpawnPowerup(type) {
    const run = this.run;
    const lane = this.player.lane;
    const d = run.d + 20;
    if (d < this.track.current.leg.junctionD - 4) {
      this.pickups.spawn(
        this.track.current,
        type,
        d,
        lane,
        laneOffset(lane, this.tuning.laneWidth),
        POWERUP_Y,
      );
    } else {
      activatePowerup(this.powerups, type, this.tuning);
    }
  }

  /** @param {JunctionType} type */
  debugForceJunction(type) {
    this.track.forceJunction(type);
  }

  /** Numbers for debugging and verification. */
  getInfo() {
    const mem = this.renderer.info.memory;
    return {
      seed: this.seed,
      phase: this.store.getState().phase,
      distance: Math.floor(this.run.d),
      speed: Math.round(this.run.speed * 10) / 10,
      score: Math.floor(this.score.score),
      coins: this.score.coins,
      calls: this.info.calls,
      triangles: this.info.triangles,
      geometries: mem.geometries,
      textures: mem.textures,
      programs: this.renderer.info.programs?.length ?? 0,
      originShifts: this.run.originShifts,
      dayPhase: this.environment.day.name,
      junction: this.track.current.leg.junction,
      toJunction: Math.round(this.track.current.leg.junctionD - this.run.d),
      lane: this.player.lane,
    };
  }

  dispose() {
    this.unsubscribe();
    this.track.clear();
    this.gary.dispose();
    this.wife.dispose();
    this.environment.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        obj.dispose();
      }
    });
    disposeMaterials(this.materials);
  }
}

const SHIELD_POP = { speed: 4, up: 3, size: 0.16, life: 0.5, gravity: 4, spread: 0.4 };
