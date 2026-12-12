import { describe, expect, it } from 'vitest';
import {
  InputController,
  actionForKey,
  isInTurnWindow,
  resolveSteer,
} from '../../src/core/input.js';

describe('input mapping', () => {
  it('maps the §2 keys to actions', () => {
    expect(actionForKey('KeyW')).toBe('jump');
    expect(actionForKey('Space')).toBe('jump');
    expect(actionForKey('KeyS')).toBe('slide');
    expect(actionForKey('KeyA')).toBe('left');
    expect(actionForKey('KeyD')).toBe('right');
    expect(actionForKey('Escape')).toBe('pause');
    expect(actionForKey('KeyP')).toBe('pause');
    expect(actionForKey('KeyM')).toBe('mute');
    expect(actionForKey('KeyQ')).toBeNull();
    expect(actionForKey('toString')).toBeNull();
  });

  it('detects the turn window as the last 0.6 s before the junction centre', () => {
    expect(isInTurnWindow(7.19, 12, 0.6)).toBe(true);
    expect(isInTurnWindow(7.21, 12, 0.6)).toBe(false);
    expect(isInTurnWindow(16.79, 28, 0.6)).toBe(true);
    expect(isInTurnWindow(16.81, 28, 0.6)).toBe(false);
    expect(isInTurnWindow(0.01, 12, 0.6)).toBe(true);
    expect(isInTurnWindow(0, 12, 0.6)).toBe(false);
    expect(isInTurnWindow(-1, 12, 0.6)).toBe(false);
  });

  it('changes lane outside the turn window', () => {
    const ctx = { inWindow: false, allowLeft: true, allowRight: true };
    expect(resolveSteer('left', ctx)).toBe('lane');
    expect(resolveSteer('right', ctx)).toBe('lane');
  });

  it('queues a turn inside the window only for directions the junction allows', () => {
    const lTurn = { inWindow: true, allowLeft: true, allowRight: false };
    expect(resolveSteer('left', lTurn)).toBe('turn');
    expect(resolveSteer('right', lTurn)).toBe('lane');
    const rTurn = { inWindow: true, allowLeft: false, allowRight: true };
    expect(resolveSteer('left', rTurn)).toBe('lane');
    expect(resolveSteer('right', rTurn)).toBe('turn');
    const tSplit = { inWindow: true, allowLeft: true, allowRight: true };
    expect(resolveSteer('left', tSplit)).toBe('turn');
    expect(resolveSteer('right', tSplit)).toBe('turn');
  });

  it('queues actions in order without growing', () => {
    const target = /** @type {Window} */ (
      /** @type {unknown} */ ({ addEventListener() {}, removeEventListener() {} })
    );
    const input = new InputController(target);
    input.push('jump');
    input.push('left');
    expect(input.shift()).toBe('jump');
    expect(input.shift()).toBe('left');
    expect(input.shift()).toBeNull();
    for (let i = 0; i < 40; i++) input.push('slide');
    expect(input.length).toBe(16);
    input.clear();
    expect(input.shift()).toBeNull();
  });
});
