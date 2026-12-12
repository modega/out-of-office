uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uBottom;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunSize;

varying vec3 vDir;

void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 col = h > 0.0
    ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.55))
    : mix(uHorizon, uBottom, clamp(-h * 5.0, 0.0, 1.0));

  vec3 sunDir = normalize(uSunDir);
  float cosA = max(dot(dir, sunDir), 0.0);
  float aboveHorizon = smoothstep(-0.02, 0.02, h);
  float sunUp = smoothstep(-0.08, 0.05, sunDir.y);

  // Wide warm glow around the sun plus a band of haze along the horizon.
  float glow = pow(cosA, 28.0) * 0.6 + pow(cosA, 5.0) * 0.22;
  float haze = pow(1.0 - abs(h), 10.0) * pow(cosA, 2.0) * 0.35;
  col += uSunColor * (glow + haze) * sunUp;

  float disc = smoothstep(cos(uSunSize * 1.3), cos(uSunSize), cosA);
  col = mix(col, uSunColor * 1.8 + vec3(0.25), disc * aboveHorizon * sunUp);

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
