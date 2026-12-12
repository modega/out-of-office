/**
 * Scoring (§8) and best-score persistence. Pure; storage is injected.
 */

export const HIGH_SCORE_KEY = 'ooo.highScore';

export function createScore() {
  return { score: 0, metres: 0, coins: 0 };
}

/** @typedef {ReturnType<typeof createScore>} ScoreState */

/** @param {ScoreState} s */
export function resetScore(s) {
  s.score = 0;
  s.metres = 0;
  s.coins = 0;
}

/**
 * Called every step with the metres run in that step.
 * @param {ScoreState} s
 * @param {number} metres
 * @param {number} multiplier
 */
export function addDistance(s, metres, multiplier) {
  s.metres += metres;
  s.score += metres * multiplier;
}

/**
 * @param {ScoreState} s
 * @param {number} multiplier
 * @param {number} coinValue 1.2 per §8
 */
export function addCoin(s, multiplier, coinValue) {
  s.coins += 1;
  s.score += coinValue * multiplier;
}

/** @param {ScoreState} s */
export function displayScore(s) {
  return Math.floor(s.score);
}

/**
 * Splits the displayed score into metres, coins and the multiplier bonus. The parts always add
 * up to the displayed total.
 * @param {ScoreState} s
 * @param {number} coinValue
 */
export function scoreBreakdown(s, coinValue) {
  const total = Math.floor(s.score);
  const metres = Math.floor(s.metres);
  const coins = Math.floor(s.coins * coinValue);
  return { metres, coins, bonus: Math.max(0, total - metres - coins), total };
}

/**
 * @typedef {object} ScoreStorage
 * @property {(key: string) => string | null} getItem
 * @property {(key: string, value: string) => void} setItem
 */

/**
 * @param {ScoreStorage | null | undefined} storage
 * @returns {number}
 */
export function loadBest(storage) {
  try {
    const value = Number(storage?.getItem(HIGH_SCORE_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

/**
 * Saves `score` if it beats the stored best.
 * @param {ScoreStorage | null | undefined} storage
 * @param {number} score displayed score
 * @returns {{ best: number, isRecord: boolean }}
 */
export function submitScore(storage, score) {
  const previous = loadBest(storage);
  if (score <= previous) return { best: previous, isRecord: false };
  try {
    storage?.setItem(HIGH_SCORE_KEY, String(score));
  } catch {
    // Storage can be unavailable (private mode); the record still counts for this session.
  }
  return { best: score, isRecord: true };
}
