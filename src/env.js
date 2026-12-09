// Studio-grade procedural environment: a savanna ("golden hour") baked into a
// PMREM so the PBR skin gets believable sky/bounce light without any textures.
import * as THREE from 'three';

export function buildEnvironment(renderer) {
  const scene = new THREE.Scene();

  // sky dome
  const skyGeo = new THREE.SphereGeometry(10, 64, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x4a76b4) },
      horizon: { value: new THREE.Color(0xd8cbb2) },
      bottom: { value: new THREE.Color(0x8a7256) },
      sunDir: { value: new THREE.Vector3(-0.55, 0.42, 0.72).normalize() },
      sunStr: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 top, horizon, bottom, sunDir;
      uniform float sunStr;
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 col = mix(horizon, top, smoothstep(0.0, 0.55, y));
        col = mix(bottom, col, smoothstep(-0.25, 0.02, y));
        // warm band near the horizon
        col += vec3(0.22, 0.13, 0.05) * exp(-abs(y) * 7.0);
        float sun = max(dot(vDir, sunDir), 0.0);
        col += vec3(1.0, 0.82, 0.6) * pow(sun, 220.0) * 6.0 * sunStr;
        col += vec3(1.0, 0.72, 0.42) * pow(sun, 8.0) * 0.35 * sunStr;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // a big soft ground disc so the lower hemisphere picks up warm earth bounce
  const groundMat = new THREE.MeshBasicMaterial({ color: 0x7d6a52 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(9, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  scene.add(ground);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.04);
  pmrem.dispose();
  return target.texture;
}
