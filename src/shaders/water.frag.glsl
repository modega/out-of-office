uniform float uTime;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uSky;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uCenter;
uniform float uGlint;

varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vWave;

#include <fog_pars_fragment>

const float TAU = 6.28318530718;
const float PERIOD = 200.0;

// Slope (d/dx, d/dz) of a small ripple; periodic over PERIOD like the big waves.
vec2 ripple(vec2 p, vec2 k, float amp, float omega) {
  vec2 kv = k * (TAU / PERIOD);
  return amp * cos(dot(kv, p) - omega * uTime) * kv;
}

void main() {
  vec2 p = vWorldPos.xz;
  vec2 slope = ripple(p, vec2(61.0, 37.0), 0.018, 3.1)
    + ripple(p, vec2(-45.0, 70.0), 0.015, 3.6)
    + ripple(p, vec2(83.0, -29.0), 0.012, 4.2)
    + ripple(p, vec2(-97.0, -64.0), 0.009, 4.9)
    + ripple(p, vec2(131.0, 89.0), 0.006, 5.7);
  vec3 n = normalize(vNormalW + vec3(-slope.x, 0.0, -slope.y));
  vec3 viewDir = normalize(cameraPosition - vWorldPos);

  // Depth-like gradient: bright shallow lagoon near the boardwalk, deeper blue further out.
  float dist = length(vWorldPos.xz - uCenter.xz);
  float depth = smoothstep(5.0, 85.0, dist);
  vec3 base = mix(uShallow, uDeep, depth);
  base += vec3(0.06, 0.1, 0.09) * smoothstep(0.04, 0.2, vWave);

  float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 4.0);
  vec3 col = mix(base, uSky, fresnel * 0.6);

  vec3 sunDir = normalize(uSunDir);
  vec3 halfDir = normalize(sunDir + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.0), 180.0);
  float sparkle = smoothstep(0.35, 0.8, spec);
  float sunUp = smoothstep(-0.05, 0.08, sunDir.y);
  col += uSunColor * (spec * 0.9 + sparkle * 2.2) * uGlint * sunUp;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
