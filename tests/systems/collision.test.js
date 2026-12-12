import { describe, expect, it } from 'vitest';
import {
  classifyHit,
  createBox,
  obstacleBox,
  playerBox,
  sphereTouchesBox,
} from '../../src/systems/collision.js';
import { OBSTACLE_DEFS } from '../../src/systems/obstacleDefs.js';

const W = 0.6;
const D = 0.5;
const TOL = 0.3;

/**
 * Player boxes for one step from d0 to d1 (lateral x0 → x1, feet y, height h).
 * @param {{ x0: number, x1: number, d0: number, d1: number, y?: number, h?: number }} s
 */
function step({ x0, x1, d0, d1, y = 0, h = 1.8 }) {
  const prev = playerBox(x0, y, h, d0, W, D, createBox());
  const swept = playerBox(x1, y, h, d1, W, D, createBox());
  swept.z0 = Math.min(swept.z0, prev.z0);
  return { prev, swept };
}

describe('collision classification', () => {
  const cart = obstacleBox(OBSTACLE_DEFS.tikiCart, 10, 0, createBox());

  it('reports a head-on hit when running into an obstacle in the same lane', () => {
    const { prev, swept } = step({ x0: 0, x1: 0, d0: 8.2, d1: 8.6 });
    expect(classifyHit(prev, swept, cart, TOL)).toBe('headOn');
  });

  it('reports a glancing hit when changing lanes into the side of an obstacle', () => {
    const { prev, swept } = step({ x0: 1.3, x1: 1.2, d0: 10, d1: 10.3 });
    expect(classifyHit(prev, swept, cart, TOL)).toBe('glancing');
  });

  it('reports a glancing hit when clipping an edge by less than 0.3 m', () => {
    const { prev, swept } = step({ x0: 1.1, x1: 1.1, d0: 8.2, d1: 8.6 });
    expect(classifyHit(prev, swept, cart, TOL)).toBe('glancing');
  });

  it('reports a glancing hit when the feet clip the top of a jump obstacle', () => {
    const castle = obstacleBox(OBSTACLE_DEFS.sandcastle, 10, 0, createBox());
    const { prev, swept } = step({ x0: 0, x1: 0, d0: 9.0, d1: 9.4, y: 0.75 });
    expect(classifyHit(prev, swept, castle, TOL)).toBe('glancing');
  });

  it('lets a jump clear a jump obstacle and a slide pass under a slide obstacle', () => {
    const castle = obstacleBox(OBSTACLE_DEFS.sandcastle, 10, 0, createBox());
    const high = step({ x0: 0, x1: 0, d0: 9.6, d1: 10.0, y: 1.2 });
    expect(classifyHit(high.prev, high.swept, castle, TOL)).toBe('none');
    const limbo = obstacleBox(OBSTACLE_DEFS.limbo, 10, 0, createBox());
    const slide = step({ x0: 0, x1: 0, d0: 9.6, d1: 10.0, h: 0.8 });
    expect(classifyHit(slide.prev, slide.swept, limbo, TOL)).toBe('none');
    const standing = step({ x0: 0, x1: 0, d0: 9.6, d1: 10.0 });
    expect(classifyHit(standing.prev, standing.swept, limbo, TOL)).toBe('headOn');
  });

  it('does not tunnel through thin obstacles at high speed', () => {
    const net = obstacleBox(OBSTACLE_DEFS.net, 10, 0, createBox());
    const { prev, swept } = step({ x0: 0, x1: 0, d0: 9.4, d1: 10.6 });
    expect(classifyHit(prev, swept, net, TOL)).toBe('headOn');
  });

  it('ignores obstacles in other lanes', () => {
    const { prev, swept } = step({ x0: 2.2, x1: 2.2, d0: 9, d1: 10 });
    expect(classifyHit(prev, swept, cart, TOL)).toBe('none');
  });

  it('tests spheres against boxes', () => {
    const box = obstacleBox(OBSTACLE_DEFS.luggage, 0, 0, createBox());
    expect(sphereTouchesBox(0, 1, 0, 0.3, box)).toBe(true);
    expect(sphereTouchesBox(0, 2.6, 0, 0.3, box)).toBe(false);
    expect(sphereTouchesBox(2.2, 0.6, 0, 0.3, box)).toBe(false);
  });
});
