/**
 * Keyboard input (§2). The mapping and the lane-vs-turn rule (§5) are pure functions; the
 * `InputController` class binds them to the DOM and queues actions without allocating.
 */

/** @typedef {'jump' | 'slide' | 'left' | 'right' | 'pause' | 'mute'} InputAction */
/** @typedef {'left' | 'right'} SteerDir */

/** @type {Readonly<Record<string, InputAction>>} */
export const KEY_BINDINGS = {
  KeyW: 'jump',
  Space: 'jump',
  ArrowUp: 'jump',
  KeyS: 'slide',
  ArrowDown: 'slide',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Escape: 'pause',
  KeyP: 'pause',
  KeyM: 'mute',
};

/**
 * @param {string} code `KeyboardEvent.code`
 * @returns {InputAction | null}
 */
export function actionForKey(code) {
  return Object.prototype.hasOwnProperty.call(KEY_BINDINGS, code) ? KEY_BINDINGS[code] : null;
}

/**
 * True during the last `windowTime` seconds of travel before the junction centre.
 * @param {number} distanceToCentre metres left to the junction centre
 * @param {number} speed current speed (m/s)
 * @param {number} windowTime 0.6 s per §5
 */
export function isInTurnWindow(distanceToCentre, speed, windowTime) {
  return distanceToCentre > 0 && distanceToCentre <= speed * windowTime;
}

/**
 * Decides whether A/D turns or changes lane (§5): inside the turn window a direction the
 * junction allows queues a turn, anything else changes lane.
 * @param {SteerDir} dir
 * @param {{ inWindow: boolean, allowLeft: boolean, allowRight: boolean }} ctx
 * @returns {'turn' | 'lane'}
 */
export function resolveSteer(dir, ctx) {
  if (!ctx.inWindow) return 'lane';
  const allowed = dir === 'left' ? ctx.allowLeft : ctx.allowRight;
  return allowed ? 'turn' : 'lane';
}

const QUEUE_SIZE = 16;

/**
 * Collects key presses between frames. Gameplay drains the queue once per frame.
 */
export class InputController {
  /**
   * @param {Window} target
   */
  constructor(target) {
    this.target = target;
    /** @type {(InputAction | null)[]} */
    this.queue = new Array(QUEUE_SIZE).fill(null);
    this.head = 0;
    this.length = 0;
    /** Set on any key or pointer press; used by the title and game-over screens. */
    this.anyPress = false;
    /** Set when Space or Enter is pressed (game-over restart). */
    this.confirmPress = false;
    /** @type {(() => void) | null} called synchronously on the first user gesture */
    this.onGesture = null;

    /** @param {KeyboardEvent} e */
    this.handleKeyDown = (e) => {
      this.onGesture?.();
      if (e.repeat) return;
      const action = actionForKey(e.code);
      if (action !== null) {
        e.preventDefault();
        this.push(action);
      }
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        this.confirmPress = true;
      }
      if (!e.ctrlKey && !e.altKey && !e.metaKey && action !== 'mute') this.anyPress = true;
    };
    /** @param {PointerEvent} e */
    this.handlePointerDown = (e) => {
      this.onGesture?.();
      if (e.button === 0) this.anyPress = true;
    };

    target.addEventListener('keydown', this.handleKeyDown);
    target.addEventListener('pointerdown', this.handlePointerDown);
  }

  /** @param {InputAction} action */
  push(action) {
    if (this.length >= QUEUE_SIZE) return;
    this.queue[(this.head + this.length) % QUEUE_SIZE] = action;
    this.length++;
  }

  /** @returns {InputAction | null} */
  shift() {
    if (this.length === 0) return null;
    const action = this.queue[this.head];
    this.queue[this.head] = null;
    this.head = (this.head + 1) % QUEUE_SIZE;
    this.length--;
    return action;
  }

  clear() {
    while (this.length > 0) this.shift();
    this.anyPress = false;
    this.confirmPress = false;
  }

  dispose() {
    this.target.removeEventListener('keydown', this.handleKeyDown);
    this.target.removeEventListener('pointerdown', this.handlePointerDown);
  }
}
