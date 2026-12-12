/**
 * Game flow state machine (§1): title → running ⇄ paused, running → caught → gameover → running.
 * Pure transition table; the app store holds the current phase.
 */

/** @typedef {'title' | 'running' | 'paused' | 'caught' | 'gameover'} Phase */
/** @typedef {'start' | 'pause' | 'resume' | 'fail' | 'caughtDone' | 'restart'} GameEvent */

/** @type {Readonly<Record<Phase, Partial<Record<GameEvent, Phase>>>>} */
const TRANSITIONS = {
  title: { start: 'running' },
  running: { pause: 'paused', fail: 'caught' },
  paused: { resume: 'running' },
  caught: { caughtDone: 'gameover' },
  gameover: { restart: 'running' },
};

/**
 * @param {Phase} phase
 * @param {GameEvent} event
 * @returns {Phase | null} next phase, or null if the event is not valid in this phase
 */
export function nextPhase(phase, event) {
  return TRANSITIONS[phase][event] ?? null;
}

/**
 * True for phases in which the run simulation advances.
 * @param {Phase} phase
 */
export function isSimulating(phase) {
  return phase === 'running' || phase === 'caught';
}
