import './ui/styles.css';
import { createGame } from './core/game.js';

const container = document.getElementById('app');
if (!container) throw new Error('Missing #app container');

const game = createGame(container);
game.start();

if (import.meta.env.DEV) {
  Object.assign(window, { __ooo: game });
  import('./debug/debugTools.js').then(({ createDebugTools }) => createDebugTools(game));
}
