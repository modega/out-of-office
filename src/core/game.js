import { RunScene } from '../scenes/runScene.js';
import { createAppStore } from '../state/appStore.js';
import { parseSeedParam } from '../systems/rng.js';
import { loadBest } from '../systems/scoring.js';
import { UI } from '../ui/ui.js';
import { AudioEngine } from './audio.js';
import { InputController } from './input.js';
import { GameLoop } from './loop.js';
import { createRenderer } from './renderer.js';
import { tuning } from './tuning.js';

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Wires renderer, store, input, audio, UI and the run scene into a running game.
 * @param {HTMLElement} container
 */
export function createGame(container) {
  const renderer = createRenderer(container);
  const storage = safeStorage();
  const store = createAppStore(loadBest(storage));
  const audio = new AudioEngine();
  const input = new InputController(window);
  const scene = new RunScene({
    renderer,
    store,
    audio,
    input,
    tuning,
    seedParam: parseSeedParam(window.location.search),
    storage,
  });
  const ui = new UI(document, store, () => scene.restart());
  scene.attachUI(ui);
  input.onGesture = () => audio.unlock();

  const loop = new GameLoop(renderer, {
    beginFrame: (dt) => scene.beginFrame(dt),
    step: (dt) => scene.step(dt),
    frame: (dt, alpha) => scene.frame(dt, alpha),
  });

  const onResize = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    scene.resize(window.innerWidth, window.innerHeight);
  };
  const onBlur = () => scene.autoPause();
  const onVisibility = () => {
    if (document.hidden) scene.autoPause();
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    renderer,
    store,
    scene,
    audio,
    input,
    tuning,
    loop,
    start() {
      loop.start();
    },
    dispose() {
      loop.stop();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      input.dispose();
      audio.dispose();
      scene.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** @typedef {ReturnType<typeof createGame>} Game */
