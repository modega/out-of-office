import { describe, expect, it } from 'vitest';
import { isSimulating, nextPhase } from '../../src/systems/gameState.js';
import { createAppStore } from '../../src/state/appStore.js';

describe('game state machine', () => {
  it('follows title → run → caught → game over → restart', () => {
    expect(nextPhase('title', 'start')).toBe('running');
    expect(nextPhase('running', 'fail')).toBe('caught');
    expect(nextPhase('caught', 'caughtDone')).toBe('gameover');
    expect(nextPhase('gameover', 'restart')).toBe('running');
  });

  it('pauses and resumes only while running', () => {
    expect(nextPhase('running', 'pause')).toBe('paused');
    expect(nextPhase('paused', 'resume')).toBe('running');
    expect(nextPhase('title', 'pause')).toBeNull();
    expect(nextPhase('caught', 'pause')).toBeNull();
    expect(nextPhase('gameover', 'pause')).toBeNull();
  });

  it('rejects invalid events', () => {
    expect(nextPhase('title', 'fail')).toBeNull();
    expect(nextPhase('paused', 'fail')).toBeNull();
    expect(nextPhase('running', 'start')).toBeNull();
    expect(nextPhase('gameover', 'resume')).toBeNull();
  });

  it('simulates only while running or during the caught scene', () => {
    expect(isSimulating('running')).toBe(true);
    expect(isSimulating('caught')).toBe(true);
    expect(isSimulating('paused')).toBe(false);
    expect(isSimulating('title')).toBe(false);
    expect(isSimulating('gameover')).toBe(false);
  });

  it('drives the app store and notifies subscribers', () => {
    const store = createAppStore(55);
    /** @type {string[]} */
    const seen = [];
    store.subscribe((s, prev) => {
      if (s.phase !== prev.phase) seen.push(s.phase);
    });
    expect(store.getState().best).toBe(55);
    expect(store.getState().dispatch('start')).toBe(true);
    expect(store.getState().dispatch('start')).toBe(false);
    store.getState().dispatch('pause');
    store.getState().dispatch('resume');
    store.getState().dispatch('fail');
    store.getState().dispatch('caughtDone');
    store.getState().dispatch('restart');
    expect(seen).toEqual(['running', 'paused', 'running', 'caught', 'gameover', 'running']);
  });
});
