import { createStore } from 'zustand/vanilla';
import { nextPhase } from '../systems/gameState.js';

/** @typedef {import('../systems/gameState.js').Phase} Phase */
/** @typedef {import('../systems/gameState.js').GameEvent} GameEvent */

/**
 * @typedef {object} RunResult
 * @property {string} cause
 * @property {number} metres
 * @property {number} coins
 * @property {number} coinCount
 * @property {number} bonus
 * @property {number} total
 * @property {number} best
 * @property {boolean} isRecord
 */

/**
 * Low-frequency app state. Per-frame run data (distance, score) lives in plain mutable objects
 * owned by the run, so the store never updates every frame.
 * @typedef {object} AppState
 * @property {Phase} phase
 * @property {number} best
 * @property {boolean} muted
 * @property {RunResult | null} result
 * @property {(event: GameEvent) => boolean} dispatch Applies a state-machine event; false if invalid.
 * @property {(result: RunResult) => void} setResult
 * @property {() => void} toggleMute
 */

/**
 * @param {number} best stored best score
 */
export function createAppStore(best) {
  /** @type {import('zustand/vanilla').StateCreator<AppState>} */
  const creator = (set, get) => ({
    phase: 'title',
    best,
    muted: false,
    result: null,
    dispatch: (event) => {
      const next = nextPhase(get().phase, event);
      if (next === null) return false;
      set({ phase: next });
      return true;
    },
    setResult: (result) => set({ result, best: result.best }),
    toggleMute: () => set({ muted: !get().muted }),
  });
  return createStore(creator);
}

/** @typedef {ReturnType<typeof createAppStore>} AppStore */
