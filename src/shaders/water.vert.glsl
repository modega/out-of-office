uniform float uTime;

varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vWave;

#include <fog_pars_vertex>

const float TAU = 6.28318530718;
// Every wave uses integer wave numbers over this period, so the field tiles every 200 m and a
// floating-origin shift by a multiple of 200 m is invisible.
const float PERIOD = 200.0;

// Returns (height, dh/dx, dh/dz) of one directional sine wave.
vec3 wave(vec2 p, vec2 k, float amp, float omega) {
  vec2 kv = k * (TAU / PERIOD);
  float phase = dot(kv, p) - omega * uTime;
  float c = cos(phase);
  return vec3(amp * sin(phase), amp * c * kv.x, amp * c * kv.y);
}

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec2 p = world.xz;
  vec3 w = wave(p, vec2(13.0, 7.0), 0.11, 1.7)
    + wave(p, vec2(-9.0, 15.0), 0.08, 1.9)
    + wave(p, vec2(21.0, -4.0), 0.06, 2.3)
    + wave(p, vec2(5.0, 24.0), 0.045, 2.6);
  world.y += w.x;
  vWave = w.x;
  vNormalW = normalize(vec3(-w.y, 1.0, -w.z));
  vWorldPos = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
