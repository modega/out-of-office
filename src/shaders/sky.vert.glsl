varying vec3 vDir;

void main() {
  vDir = position;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  // Keep the dome on the far plane so it never occludes the scene.
  gl_Position.z = gl_Position.w;
}
