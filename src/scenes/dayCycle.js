import * as THREE from 'three';

/** Morning → golden hour → sunset → dusk takes DAY_LENGTH seconds, then fades back to morning. */
export const DAY_LENGTH = 240;
export const DAY_FADE = 20;
export const DAY_CYCLE = DAY_LENGTH + DAY_FADE;

/**
 * @typedef {object} DayKey
 * @property {number} at position in the morning→dusk span (0..1)
 * @property {string} name
 * @property {number} elevation sun elevation in degrees
 * @property {number} azimuth sun azimuth in degrees
 * @property {number} sun
 * @property {number} sunIntensity
 * @property {number} hemiSky
 * @property {number} hemiGround
 * @property {number} hemiIntensity
 * @property {number} top
 * @property {number} horizon
 * @property {number} shallow
 * @property {number} deep
 * @property {number} glint
 */

/** @type {DayKey[]} */
const KEYS = [
  {
    at: 0,
    name: 'Morning',
    elevation: 40,
    azimuth: 135,
    sun: 0xfff3d6,
    sunIntensity: 2.7,
    hemiSky: 0xcbe9ff,
    hemiGround: 0xf6dcae,
    hemiIntensity: 1.45,
    top: 0x3d9bff,
    horizon: 0xc6eeff,
    shallow: 0x3fe6d2,
    deep: 0x0a8ec4,
    glint: 1,
  },
  {
    at: 0.36,
    name: 'Golden hour',
    elevation: 17,
    azimuth: 205,
    sun: 0xffc06a,
    sunIntensity: 2.5,
    hemiSky: 0xffdcae,
    hemiGround: 0xf0c08a,
    hemiIntensity: 1.2,
    top: 0x4f8ee0,
    horizon: 0xffd59c,
    shallow: 0x4ad7c0,
    deep: 0x177fae,
    glint: 1.2,
  },
  {
    at: 0.68,
    name: 'Sunset',
    elevation: 4,
    azimuth: 248,
    sun: 0xff7a3c,
    sunIntensity: 2.0,
    hemiSky: 0xffa486,
    hemiGround: 0xc98a6c,
    hemiIntensity: 1.0,
    top: 0x5a60c0,
    horizon: 0xff8f60,
    shallow: 0x3db2b5,
    deep: 0x2b5c98,
    glint: 1.3,
  },
  {
    at: 1,
    name: 'Dusk',
    elevation: -5,
    azimuth: 275,
    sun: 0xa98aff,
    sunIntensity: 0.75,
    hemiSky: 0x7a76c4,
    hemiGround: 0x4f4468,
    hemiIntensity: 0.75,
    top: 0x1c2358,
    horizon: 0x9c6290,
    shallow: 0x2a8399,
    deep: 0x172f61,
    glint: 0.5,
  },
];

const DEG = Math.PI / 180;
const MIN_LIGHT_ELEVATION = 14;

/**
 * Evaluates the day cycle into reusable colour/vector outputs (no per-frame allocation).
 */
export class DayCycle {
  constructor() {
    this.keys = KEYS.map((k) => ({
      ...k,
      sunC: new THREE.Color(k.sun),
      hemiSkyC: new THREE.Color(k.hemiSky),
      hemiGroundC: new THREE.Color(k.hemiGround),
      topC: new THREE.Color(k.top),
      horizonC: new THREE.Color(k.horizon),
      shallowC: new THREE.Color(k.shallow),
      deepC: new THREE.Color(k.deep),
    }));
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.lightDir = new THREE.Vector3(0, 1, 0);
    this.sunColor = new THREE.Color();
    this.sunIntensity = 1;
    this.hemiSky = new THREE.Color();
    this.hemiGround = new THREE.Color();
    this.hemiIntensity = 1;
    this.top = new THREE.Color();
    this.horizon = new THREE.Color();
    this.shallow = new THREE.Color();
    this.deep = new THREE.Color();
    this.glint = 1;
    this.name = KEYS[0].name;
    this.evaluate(0);
  }

  /** @param {number} time seconds into the run */
  evaluate(time) {
    const t = ((time % DAY_CYCLE) + DAY_CYCLE) % DAY_CYCLE;
    const keys = this.keys;
    let a = keys[keys.length - 1];
    let b = keys[0];
    let k = 0;
    if (t < DAY_LENGTH) {
      const u = t / DAY_LENGTH;
      for (let i = 0; i < keys.length - 1; i++) {
        if (u <= keys[i + 1].at) {
          a = keys[i];
          b = keys[i + 1];
          k = (u - a.at) / (b.at - a.at);
          break;
        }
      }
    } else {
      k = (t - DAY_LENGTH) / DAY_FADE;
    }
    k = k * k * (3 - 2 * k);
    this.sunColor.lerpColors(a.sunC, b.sunC, k);
    this.hemiSky.lerpColors(a.hemiSkyC, b.hemiSkyC, k);
    this.hemiGround.lerpColors(a.hemiGroundC, b.hemiGroundC, k);
    this.top.lerpColors(a.topC, b.topC, k);
    this.horizon.lerpColors(a.horizonC, b.horizonC, k);
    this.shallow.lerpColors(a.shallowC, b.shallowC, k);
    this.deep.lerpColors(a.deepC, b.deepC, k);
    this.sunIntensity = a.sunIntensity + (b.sunIntensity - a.sunIntensity) * k;
    this.hemiIntensity = a.hemiIntensity + (b.hemiIntensity - a.hemiIntensity) * k;
    this.glint = a.glint + (b.glint - a.glint) * k;
    const elevation = a.elevation + (b.elevation - a.elevation) * k;
    const azimuth = (a.azimuth + (b.azimuth - a.azimuth) * k) * DEG;
    setDirection(this.sunDir, elevation * DEG, azimuth);
    setDirection(this.lightDir, Math.max(elevation, MIN_LIGHT_ELEVATION) * DEG, azimuth);
    this.name = k < 0.5 ? a.name : b.name;
  }
}

/**
 * @param {THREE.Vector3} out
 * @param {number} elevation radians
 * @param {number} azimuth radians
 */
function setDirection(out, elevation, azimuth) {
  const c = Math.cos(elevation);
  out.set(c * Math.sin(azimuth), Math.sin(elevation), c * Math.cos(azimuth));
}
