/**
 * Frame loop on `renderer.setAnimationLoop` with a clamped delta and a fixed-step accumulator.
 */

/**
 * @typedef {object} LoopHandlers
 * @property {(dt: number) => void} beginFrame once per frame, before the fixed steps (input)
 * @property {(dt: number) => void} step fixed-rate simulation step
 * @property {(dt: number, alpha: number) => void} frame per-frame visuals and render
 */

export const FIXED_STEP = 1 / 60;
export const MAX_FRAME_DELTA = 0.1;
const MAX_STEPS = 8;

export class GameLoop {
  /**
   * @param {{ setAnimationLoop: (cb: ((time: number) => void) | null) => void }} renderer
   * @param {LoopHandlers} handlers
   */
  constructor(renderer, handlers) {
    this.renderer = renderer;
    this.handlers = handlers;
    this.accumulator = 0;
    /** Debug slow-motion / freeze factor applied to the frame delta. */
    this.timeScale = 1;
    /** @type {number | null} */
    this.lastTime = null;
    /** @param {number} timeMs */
    this.tick = (timeMs) => {
      const now = timeMs / 1000;
      const raw = this.lastTime === null ? 0 : now - this.lastTime;
      this.lastTime = now;
      const dt = Math.min(Math.max(raw, 0), MAX_FRAME_DELTA) * this.timeScale;
      this.handlers.beginFrame(dt);
      this.accumulator += dt;
      let steps = 0;
      while (this.accumulator >= FIXED_STEP && steps < MAX_STEPS) {
        this.handlers.step(FIXED_STEP);
        this.accumulator -= FIXED_STEP;
        steps++;
      }
      if (steps === MAX_STEPS) this.accumulator = 0;
      this.handlers.frame(dt, this.accumulator / FIXED_STEP);
    };
  }

  start() {
    this.lastTime = null;
    this.renderer.setAnimationLoop(this.tick);
  }

  stop() {
    this.renderer.setAnimationLoop(null);
  }
}
