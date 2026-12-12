/**
 * Procedural audio with the native Web Audio API (§9): every sound is synthesised, no files.
 * The AudioContext is created on the first user gesture.
 */

/** @typedef {'coin' | 'jump' | 'slide' | 'powerup' | 'stumble' | 'splash' | 'caught' | 'shield' | 'ring' | 'land' | 'turn'} SoundName */

const BPM = 116;
const EIGHTH = 60 / BPM / 2;

// Four bars of calypso in C (C - F - G - C), eight eighth-notes per bar; 0 = rest.
// prettier-ignore
const MELODY = [
  76, 0, 79, 76, 0, 72, 74, 76,
  77, 0, 81, 77, 0, 72, 74, 77,
  79, 0, 83, 79, 0, 74, 77, 76,
  76, 74, 72, 0, 67, 0, 72, 0,
];
const CHORDS = [
  [60, 64, 67],
  [65, 69, 72],
  [67, 71, 74],
  [60, 64, 67],
];
const BASS_ROOTS = [36, 41, 43, 36];
/** Steel-pan partials: [frequency multiple, relative gain]. */
const PAN_PARTIALS = [
  [1, 1],
  [2, 0.42],
  [3.01, 0.12],
];

/** @param {number} midi */
function freq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AudioEngine {
  constructor() {
    /** @type {AudioContext | null} */
    this.ctx = null;
    /** @type {GainNode | null} */
    this.master = null;
    /** @type {GainNode | null} */
    this.sfx = null;
    /** @type {GainNode | null} */
    this.music = null;
    /** @type {AudioBuffer | null} */
    this.noise = null;
    this.muted = false;
    this.paused = false;
    this.musicRequested = false;
    /** @type {AudioBufferSourceNode | null} */
    this.musicSource = null;
  }

  get ready() {
    return this.ctx !== null;
  }

  /** Must run inside a user-gesture handler. Safe to call repeatedly. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.paused) void this.ctx.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 4;
    compressor.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(compressor);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.8;
    this.sfx.connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = 0.32;
    this.music.connect(this.master);
    const length = Math.floor(ctx.sampleRate * 1.0);
    this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.startMusic();
  }

  /** @param {boolean} muted */
  setMuted(muted) {
    this.muted = muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
  }

  /** @param {boolean} paused */
  setPaused(paused) {
    this.paused = paused;
    if (!this.ctx) return;
    if (paused) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  startMusic() {
    if (!this.ctx || this.musicRequested) return;
    this.musicRequested = true;
    void this.renderMusicLoop().then((buffer) => {
      if (!this.ctx || !this.music || !this.musicRequested) return;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(this.music);
      source.start();
      this.musicSource = source;
    });
  }

  stopMusic() {
    this.musicRequested = false;
    if (this.musicSource) {
      this.musicSource.stop();
      this.musicSource.disconnect();
    }
    this.musicSource = null;
  }

  /**
   * Renders the four-bar steel-drum loop offline from oscillators, so playback creates no audio
   * nodes at runtime. Two passes are rendered and the second kept: it already contains the note
   * tails of the first, which makes the loop seamless.
   * @returns {Promise<AudioBuffer>}
   */
  async renderMusicLoop() {
    const ctx = /** @type {AudioContext} */ (this.ctx);
    const rate = ctx.sampleRate;
    const loopLength = Math.round(MELODY.length * EIGHTH * rate);
    const offline = new OfflineAudioContext(1, loopLength * 2, rate);
    const bus = offline.createGain();
    bus.connect(offline.destination);
    for (let pass = 0; pass < 2; pass++) {
      for (let step = 0; step < MELODY.length; step++) {
        this.playStep(offline, bus, step, (pass * MELODY.length + step) * EIGHTH);
      }
    }
    const rendered = await offline.startRendering();
    const loop = ctx.createBuffer(1, loopLength, rate);
    loop.getChannelData(0).set(rendered.getChannelData(0).subarray(loopLength, loopLength * 2));
    return loop;
  }

  /**
   * @param {BaseAudioContext} ctx
   * @param {AudioNode} out
   * @param {number} step
   * @param {number} time
   */
  playStep(ctx, out, step, time) {
    const bar = Math.floor(step / 8);
    const beat = step % 8;
    const note = MELODY[step];
    if (note > 0) this.pan(ctx, out, time, note, 0.22, 0.55);
    if (beat % 2 === 1) {
      for (const n of CHORDS[bar]) this.pan(ctx, out, time, n, 0.06, 0.25);
    }
    const root = BASS_ROOTS[bar];
    if (beat === 0 || beat === 4) this.bass(ctx, out, time, root, 0.32);
    if (beat === 3 || beat === 7) this.bass(ctx, out, time, root + 7, 0.22);
    this.shaker(ctx, out, time, beat % 2 === 1 ? 0.05 : 0.025);
  }

  /**
   * Steel-pan voice: fundamental plus octave and a slightly sharp twelfth, fast attack.
   * @param {BaseAudioContext} ctx
   * @param {AudioNode} out
   * @param {number} time
   * @param {number} midi
   * @param {number} gain
   * @param {number} duration
   */
  pan(ctx, out, time, midi, gain, duration) {
    const f = freq(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    env.connect(out);
    for (const [mult, amp] of PAN_PARTIALS) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.value = amp;
      osc.connect(g).connect(env);
      osc.start(time);
      osc.stop(time + duration + 0.02);
    }
  }

  /**
   * @param {BaseAudioContext} ctx
   * @param {AudioNode} out
   * @param {number} time
   * @param {number} midi
   * @param {number} gain
   */
  bass(ctx, out, time, midi, gain) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, time + EIGHTH * 1.8);
    osc.connect(env).connect(out);
    osc.start(time);
    osc.stop(time + EIGHTH * 2);
  }

  /**
   * @param {BaseAudioContext} ctx
   * @param {AudioNode} out
   * @param {number} time
   * @param {number} gain
   */
  shaker(ctx, out, time, gain) {
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6000;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
    src.connect(hp).connect(env).connect(out);
    src.start(time, Math.random() * 0.5, 0.08);
  }

  /** @param {SoundName} name */
  play(name) {
    const ctx = this.ctx;
    if (!ctx || this.paused || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    switch (name) {
      case 'coin':
        this.tone(t, 'square', 1318, 1318, 0.05, 0.08);
        this.tone(t + 0.05, 'square', 1975, 1975, 0.12, 0.07);
        break;
      case 'jump':
        this.tone(t, 'triangle', 280, 720, 0.18, 0.22);
        break;
      case 'slide':
        this.noiseBurst(t, 'bandpass', 2600, 700, 0.32, 0.35);
        break;
      case 'powerup':
        [72, 76, 79, 84, 88].forEach((n, i) =>
          this.tone(t + i * 0.06, 'triangle', freq(n), freq(n), 0.12, 0.18),
        );
        break;
      case 'stumble':
        this.tone(t, 'sine', 170, 55, 0.22, 0.45);
        this.wobble(t + 0.05, 320, 0.45, 0.16);
        break;
      case 'splash':
        this.noiseBurst(t, 'lowpass', 4200, 300, 0.75, 0.6);
        for (let i = 0; i < 5; i++) {
          const f = 700 + Math.random() * 900;
          this.tone(t + 0.08 + Math.random() * 0.4, 'sine', f, f * 1.6, 0.06, 0.08);
        }
        break;
      case 'caught':
        [55, 54, 53].forEach((n, i) => this.trombone(t + i * 0.3, n, 0.27, false));
        this.trombone(t + 0.9, 52, 0.85, true);
        break;
      case 'shield':
        this.tone(t, 'sine', 1200, 1800, 0.15, 0.2);
        this.noiseBurst(t, 'highpass', 3000, 3000, 0.15, 0.2);
        break;
      case 'ring':
        for (let i = 0; i < 10; i++) {
          this.tone(
            t + i * 0.045,
            'square',
            i % 2 === 0 ? 1320 : 1660,
            i % 2 === 0 ? 1320 : 1660,
            0.04,
            0.05,
          );
        }
        break;
      case 'land':
        this.tone(t, 'sine', 140, 60, 0.1, 0.2);
        break;
      case 'turn':
        this.noiseBurst(t, 'bandpass', 600, 1800, 0.18, 0.15);
        break;
    }
  }

  /**
   * @param {number} t
   * @param {OscillatorType} type
   * @param {number} f0
   * @param {number} f1
   * @param {number} duration
   * @param {number} gain
   */
  tone(t, type, f0, f1, duration, gain) {
    const ctx = /** @type {AudioContext} */ (this.ctx);
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + duration);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(env).connect(/** @type {GainNode} */ (this.sfx));
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  /**
   * @param {number} t
   * @param {BiquadFilterType} type
   * @param {number} f0
   * @param {number} f1
   * @param {number} duration
   * @param {number} gain
   */
  noiseBurst(t, type, f0, f1, duration, gain) {
    const ctx = /** @type {AudioContext} */ (this.ctx);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(f1, t + duration);
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src
      .connect(filter)
      .connect(env)
      .connect(/** @type {GainNode} */ (this.sfx));
    src.start(t, 0, duration + 0.05);
  }

  /**
   * @param {number} t
   * @param {number} f
   * @param {number} duration
   * @param {number} gain
   */
  wobble(t, f, duration, gain) {
    const ctx = /** @type {AudioContext} */ (this.ctx);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 14;
    const depth = ctx.createGain();
    depth.gain.value = f * 0.25;
    lfo.connect(depth).connect(osc.frequency);
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(env).connect(/** @type {GainNode} */ (this.sfx));
    osc.start(t);
    lfo.start(t);
    osc.stop(t + duration);
    lfo.stop(t + duration);
  }

  /**
   * Muted "wah" for the sad trombone.
   * @param {number} t
   * @param {number} midi
   * @param {number} duration
   * @param {boolean} vibrato
   */
  trombone(t, midi, duration, vibrato) {
    const ctx = /** @type {AudioContext} */ (this.ctx);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq(midi);
    if (vibrato) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 6;
      const depth = ctx.createGain();
      depth.gain.value = 4;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + duration);
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, t);
    filter.frequency.linearRampToValueAtTime(1400, t + 0.08);
    filter.frequency.exponentialRampToValueAtTime(500, t + duration);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.3, t + 0.04);
    env.gain.setValueAtTime(0.3, t + duration * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc
      .connect(filter)
      .connect(env)
      .connect(/** @type {GainNode} */ (this.sfx));
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  dispose() {
    this.stopMusic();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
  }
}
