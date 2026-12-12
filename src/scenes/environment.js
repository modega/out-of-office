import * as THREE from 'three';
import skyVertex from '../shaders/sky.vert.glsl?raw';
import skyFragment from '../shaders/sky.frag.glsl?raw';
import waterVertex from '../shaders/water.vert.glsl?raw';
import waterFragment from '../shaders/water.frag.glsl?raw';
import { DayCycle } from './dayCycle.js';

export const WATER_LEVEL = -0.6;
const WATER_SIZE = 400;
const WATER_SEGMENTS = 128;
// 400 / 128 = 3.125 m; 200 m (the wave period and origin-shift step) is a whole number of cells.
const WATER_CELL = WATER_SIZE / WATER_SEGMENTS;
const SHADOW_EXTENT = 24;

/**
 * Sky dome, water, fog and lights, all driven by the day cycle.
 */
export class Environment {
  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    this.day = new DayCycle();
    this.fog = new THREE.Fog(0xc6eeff, 60, 195);
    scene.fog = this.fog;

    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: {
        uTop: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uBottom: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunColor: { value: new THREE.Color() },
        uSunSize: { value: 0.05 },
      },
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), this.skyMaterial);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    scene.add(this.sky);

    const waterGeometry = new THREE.PlaneGeometry(
      WATER_SIZE,
      WATER_SIZE,
      WATER_SEGMENTS,
      WATER_SEGMENTS,
    );
    waterGeometry.rotateX(-Math.PI / 2);
    this.waterMaterial = new THREE.ShaderMaterial({
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uShallow: { value: new THREE.Color() },
          uDeep: { value: new THREE.Color() },
          uSky: { value: new THREE.Color() },
          uSunDir: { value: new THREE.Vector3(0, 1, 0) },
          uSunColor: { value: new THREE.Color() },
          uCenter: { value: new THREE.Vector3() },
          uGlint: { value: 1 },
        },
      ]),
      fog: true,
    });
    this.water = new THREE.Mesh(waterGeometry, this.waterMaterial);
    this.water.position.y = WATER_LEVEL;
    this.water.frustumCulled = false;
    scene.add(this.water);

    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = -SHADOW_EXTENT;
    cam.right = SHADOW_EXTENT;
    cam.top = SHADOW_EXTENT;
    cam.bottom = -SHADOW_EXTENT;
    cam.near = 1;
    cam.far = 140;
    cam.updateProjectionMatrix();
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 2;
    scene.add(this.sun, this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xcbe9ff, 0xf6dcae, 1.4);
    scene.add(this.hemi);
  }

  /**
   * @param {number} dayTime seconds into the day cycle
   * @param {THREE.Vector3} focus point the water, light and shadow camera follow (Gary)
   * @param {THREE.Camera} camera
   * @param {number} time animation time for the water
   */
  update(dayTime, focus, camera, time) {
    const day = this.day;
    day.evaluate(dayTime);

    const su = this.skyMaterial.uniforms;
    su.uTop.value.copy(day.top);
    su.uHorizon.value.copy(day.horizon);
    su.uBottom.value.copy(day.horizon);
    su.uSunDir.value.copy(day.sunDir);
    su.uSunColor.value.copy(day.sunColor);
    this.sky.position.copy(camera.position);
    this.fog.color.copy(day.horizon);

    this.water.position.x = Math.round(focus.x / WATER_CELL) * WATER_CELL;
    this.water.position.z = Math.round(focus.z / WATER_CELL) * WATER_CELL;
    const wu = this.waterMaterial.uniforms;
    wu.uTime.value = time;
    wu.uShallow.value.copy(day.shallow);
    wu.uDeep.value.copy(day.deep);
    wu.uSky.value.copy(day.horizon).lerp(day.top, 0.35);
    wu.uSunDir.value.copy(day.sunDir);
    wu.uSunColor.value.copy(day.sunColor);
    wu.uCenter.value.copy(focus);
    wu.uGlint.value = day.glint;

    this.sun.color.copy(day.sunColor);
    this.sun.intensity = day.sunIntensity;
    this.sun.position.copy(focus).addScaledVector(day.lightDir, 70);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();
    this.hemi.color.copy(day.hemiSky);
    this.hemi.groundColor.copy(day.hemiGround);
    this.hemi.intensity = day.hemiIntensity;
  }

  dispose() {
    this.scene.remove(this.sky, this.water, this.sun, this.sun.target, this.hemi);
    this.sky.geometry.dispose();
    this.skyMaterial.dispose();
    this.water.geometry.dispose();
    this.waterMaterial.dispose();
    this.sun.dispose();
    this.hemi.dispose();
    this.scene.fog = null;
  }
}
