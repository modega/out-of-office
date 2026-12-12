import GUI from 'lil-gui';
import StatsModule from 'stats.js';
import { POWERUP_TYPES } from '../systems/powerups.js';
import { HitboxOverlay } from './hitboxes.js';

/** @type {typeof import('three/addons/libs/stats.module.js').default} */
const Stats = StatsModule;

/** @typedef {import('../core/game.js').Game} Game */
/** @typedef {import('../systems/generator.js').JunctionType} JunctionType */

/**
 * Dev-only tools (§11): lil-gui for tuning and cheats, stats.js, hitbox overlay.
 * Loaded through a dynamic import guarded by `import.meta.env.DEV`.
 * @param {Game} game
 */
export function createDebugTools(game) {
  const { scene, tuning } = game;

  const stats = new Stats();
  stats.showPanel(0);
  stats.dom.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:30;';
  document.body.appendChild(stats.dom);

  const gui = new GUI({ title: 'Debug' });
  gui.domElement.style.cssText = 'position:fixed;top:96px;left:8px;right:auto;z-index:30;';
  // Keep clicks and typing in the dev panels from reaching the game's window listeners, and hand
  // keyboard focus back to the game after a panel button is clicked.
  /** @param {Event} e */
  const stop = (e) => e.stopPropagation();
  /** @param {KeyboardEvent} e */
  const stopTyping = (e) => {
    const target = e.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
      e.stopPropagation();
  };
  for (const el of [gui.domElement, stats.dom]) {
    el.addEventListener('pointerdown', stop);
    el.addEventListener('keydown', stopTyping);
  }
  gui.domElement.addEventListener('click', (e) => {
    const button = e.target instanceof Element ? e.target.closest('button') : null;
    if (button) button.blur();
  });

  const tf = gui.addFolder('Tuning (§3)');
  tf.add(tuning, 'laneWidth', 1.6, 3, 0.05);
  tf.add(tuning, 'laneChangeTime', 0.05, 0.5, 0.01);
  tf.add(tuning, 'speedStart', 4, 30, 0.5);
  tf.add(tuning, 'speedMax', 8, 50, 0.5);
  tf.add(tuning, 'speedRampTime', 10, 400, 5);
  tf.add(tuning, 'jumpApex', 0.8, 3, 0.05);
  tf.add(tuning, 'jumpAirTime', 0.3, 1.5, 0.01);
  tf.add(tuning, 'jumpBufferTime', 0, 0.4, 0.01);
  tf.add(tuning, 'slideDuration', 0.2, 2, 0.05);
  tf.add(tuning, 'standHeight', 1.2, 2.4, 0.05);
  tf.add(tuning, 'slideHeight', 0.4, 1.2, 0.05);
  tf.add(tuning, 'turnWindowTime', 0.2, 1.5, 0.05);
  tf.add(tuning, 'stumbleWindow', 1, 12, 0.5);
  tf.close();

  const cheats = gui.addFolder('Cheats');
  cheats.add(scene.debug, 'godMode').name('God mode');
  cheats.add(scene.debug, 'showHitboxes').name('Show hitboxes');
  cheats.add(game.loop, 'timeScale', 0, 2, 0.05).name('Time scale');

  const spawn = gui.addFolder('Spawn power-up');
  /** @type {Record<string, () => void>} */
  const spawners = {};
  for (const type of POWERUP_TYPES) {
    spawners[type] = () => scene.debugSpawnPowerup(type);
    spawn.add(spawners, type);
  }

  const junction = { next: 'random' };
  gui
    .add(junction, 'next', ['random', 'L', 'R', 'T'])
    .name('Force next junction')
    .onChange((/** @type {string} */ value) => {
      if (value === 'L' || value === 'R' || value === 'T') scene.debugForceJunction(value);
    });

  const info = {
    seed: '',
    phase: '',
    distance: 0,
    speed: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    dayPhase: '',
    originShifts: 0,
  };
  const infoFolder = gui.addFolder('Run info');
  for (const key of /** @type {(keyof typeof info)[]} */ (Object.keys(info))) {
    infoFolder.add(info, key).disable().listen();
  }

  const hitboxes = new HitboxOverlay(scene.scene);
  let frame = 0;
  scene.debugHooks = {
    afterFrame() {
      stats.update();
      if (scene.debug.showHitboxes) hitboxes.update(scene);
      else hitboxes.hide();
      if (frame++ % 15 !== 0) return;
      const i = scene.getInfo();
      info.seed = String(i.seed);
      info.phase = i.phase;
      info.distance = i.distance;
      info.speed = i.speed;
      info.drawCalls = i.calls;
      info.triangles = i.triangles;
      info.geometries = i.geometries;
      info.textures = i.textures;
      info.dayPhase = i.dayPhase;
      info.originShifts = i.originShifts;
    },
  };

  return {
    gui,
    stats,
    dispose() {
      scene.debugHooks = null;
      hitboxes.dispose();
      gui.destroy();
      stats.dom.remove();
    },
  };
}
