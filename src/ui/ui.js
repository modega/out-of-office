import { POWERUP_TYPES } from '../systems/powerups.js';

/** @typedef {import('../systems/powerups.js').PowerupType} PowerupType */
/** @typedef {import('../state/appStore.js').AppStore} AppStore */
/** @typedef {import('../state/appStore.js').RunResult} RunResult */
/** @typedef {import('../systems/gameState.js').Phase} Phase */

// Precomputed strings so per-frame HUD updates do not allocate.
const PERCENT = Array.from({ length: 101 }, (_, i) => String(i / 100));
const WIFE_TRAVEL_PX = 206;
const WIFE_X = Array.from(
  { length: 101 },
  (_, i) => `translateX(${Math.round((i / 100) * WIFE_TRAVEL_PX)}px)`,
);

export function createHudData() {
  return {
    metres: 0,
    coins: 0,
    score: 0,
    multiplier: false,
    /** @type {Record<PowerupType, number>} */
    powerups: { magnet: 0, shield: 0, multiplier: 0, dash: 0 },
    /** Wife closeness 0 (off-screen) .. 1 (right behind Gary). */
    wife: 0,
    turnVisible: false,
    turnLeft: false,
    turnRight: false,
    /** @type {'left' | 'right' | null} */
    turnQueued: null,
  };
}

/** @typedef {ReturnType<typeof createHudData>} HudData */

/**
 * @param {Document} doc
 * @param {string} id
 */
function byId(doc, id) {
  const el = doc.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}

/**
 * HTML/CSS overlay (§10): title, HUD, pause and game-over screens.
 */
export class UI {
  /**
   * @param {Document} doc
   * @param {AppStore} store
   * @param {() => void} onRestart
   */
  constructor(doc, store, onRestart) {
    const $ = (/** @type {string} */ id) => byId(doc, id);
    this.title = $('title-screen');
    this.hud = $('hud');
    this.pause = $('pause-screen');
    this.gameover = $('gameover-screen');
    this.metres = $('hud-metres');
    this.coins = $('hud-coins');
    this.coinsStat = /** @type {HTMLElement} */ (this.coins.parentElement);
    this.score = $('hud-score');
    this.multiplierBadge = $('hud-multiplier');
    this.wifeMeter = $('wife-meter');
    this.wifeMarker = $('wife-marker');
    this.turnHint = $('turn-hint');
    this.turnLeft = $('turn-left');
    this.turnRight = $('turn-right');
    this.toastEl = $('toast');
    this.mute = $('mute-indicator');
    this.titleBest = $('title-best');
    this.goCause = $('go-cause');
    this.goMetres = $('go-metres');
    this.goCoins = $('go-coins');
    this.goCoinCount = $('go-coin-count');
    this.goBonus = $('go-bonus');
    this.goTotal = $('go-total');
    this.goBest = $('go-best');
    this.goRecord = $('go-record');
    this.restartButton = $('restart-btn');
    /** @type {Record<PowerupType, HTMLElement>} */
    this.powerupEls = /** @type {Record<PowerupType, HTMLElement>} */ ({});
    for (const type of POWERUP_TYPES) {
      const el = doc.querySelector(`.powerup[data-type="${type}"]`);
      if (!(el instanceof HTMLElement)) throw new Error(`Missing power-up slot ${type}`);
      this.powerupEls[type] = el;
    }
    this.last = {
      metres: -1,
      coins: -1,
      score: -1,
      multiplier: false,
      /** @type {Record<PowerupType, number>} */
      powerups: { magnet: -1, shield: -1, multiplier: -1, dash: -1 },
      wife: -1,
      danger: false,
      turnVisible: false,
      turnLeft: false,
      turnRight: false,
      /** @type {'left' | 'right' | null} */
      turnQueued: null,
    };

    this.restartButton.addEventListener('click', (e) => {
      e.stopPropagation();
      onRestart();
    });
    this.restartButton.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.toastEl.addEventListener('animationend', () => this.toastEl.classList.add('hidden'));

    const state = store.getState();
    this.showPhase(state.phase);
    this.setBest(state.best);
    this.setMuted(state.muted);
    store.subscribe((s, prev) => {
      if (s.result !== prev.result && s.result) this.showResult(s.result);
      if (s.phase !== prev.phase) this.showPhase(s.phase);
      if (s.best !== prev.best) this.setBest(s.best);
      if (s.muted !== prev.muted) this.setMuted(s.muted);
    });
  }

  /** @param {Phase} phase */
  showPhase(phase) {
    this.title.classList.toggle('hidden', phase !== 'title');
    this.pause.classList.toggle('hidden', phase !== 'paused');
    this.gameover.classList.toggle('hidden', phase !== 'gameover');
    this.hud.classList.toggle('hidden', phase === 'title' || phase === 'gameover');
    if (phase === 'running') this.resetHud();
  }

  resetHud() {
    this.last.metres = -1;
    this.last.coins = -1;
    this.last.score = -1;
  }

  /** @param {number} best */
  setBest(best) {
    const text = String(best);
    this.titleBest.textContent = text;
    this.goBest.textContent = text;
  }

  /** @param {boolean} muted */
  setMuted(muted) {
    this.mute.classList.toggle('hidden', !muted);
  }

  /** @param {RunResult} r */
  showResult(r) {
    this.goCause.textContent = r.cause;
    this.goMetres.textContent = String(r.metres);
    this.goCoins.textContent = String(r.coins);
    this.goCoinCount.textContent = String(r.coinCount);
    this.goBonus.textContent = String(r.bonus);
    this.goTotal.textContent = String(r.total);
    this.goBest.textContent = String(r.best);
    this.goRecord.classList.toggle('hidden', !r.isRecord);
  }

  /** @param {HudData} h */
  updateHud(h) {
    const last = this.last;
    if (h.metres !== last.metres) {
      last.metres = h.metres;
      this.metres.textContent = String(h.metres);
    }
    if (h.coins !== last.coins) {
      last.coins = h.coins;
      this.coins.textContent = String(h.coins);
    }
    if (h.score !== last.score) {
      last.score = h.score;
      this.score.textContent = String(h.score);
    }
    if (h.multiplier !== last.multiplier) {
      last.multiplier = h.multiplier;
      this.multiplierBadge.classList.toggle('hidden', !h.multiplier);
    }
    for (let i = 0; i < POWERUP_TYPES.length; i++) {
      const type = POWERUP_TYPES[i];
      const pct = Math.round(Math.min(1, Math.max(0, h.powerups[type])) * 100);
      if (pct === last.powerups[type]) continue;
      const el = this.powerupEls[type];
      if (pct > 0 !== last.powerups[type] > 0) el.classList.toggle('hidden', pct === 0);
      last.powerups[type] = pct;
      el.style.setProperty('--p', PERCENT[pct]);
    }
    const wife = Math.round(Math.min(1, Math.max(0, h.wife)) * 100);
    if (wife !== last.wife) {
      last.wife = wife;
      this.wifeMarker.style.transform = WIFE_X[wife];
      const danger = wife > 70;
      if (danger !== last.danger) {
        last.danger = danger;
        this.wifeMeter.classList.toggle('danger', danger);
      }
    }
    if (h.turnVisible !== last.turnVisible) {
      last.turnVisible = h.turnVisible;
      this.turnHint.classList.toggle('hidden', !h.turnVisible);
    }
    if (h.turnLeft !== last.turnLeft) {
      last.turnLeft = h.turnLeft;
      this.turnLeft.classList.toggle('allowed', h.turnLeft);
    }
    if (h.turnRight !== last.turnRight) {
      last.turnRight = h.turnRight;
      this.turnRight.classList.toggle('allowed', h.turnRight);
    }
    if (h.turnQueued !== last.turnQueued) {
      last.turnQueued = h.turnQueued;
      this.turnLeft.classList.toggle('queued', h.turnQueued === 'left');
      this.turnRight.classList.toggle('queued', h.turnQueued === 'right');
    }
  }

  /** @param {string} text */
  toast(text) {
    const el = this.toastEl;
    el.textContent = text;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }

  bumpCoins() {
    const el = this.coinsStat;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }
}
