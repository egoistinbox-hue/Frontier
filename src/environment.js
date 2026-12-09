// Savanna environment: dusty ground, rocks, dry grass, acacia, sky, dust.
import * as THREE from 'three';
import { makeGroundTexture, makeGrassTexture } from './textures.js';

function mulberry(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildEnvironment(scene) {
  const rand = mulberry(31337);
  const env = new THREE.Group();
  env.name = 'Savanna';

  // ----- ground -----
  const groundTex = makeGroundTexture(THREE);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(30, 64),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  env.add(ground);

  // ----- rocks -----
  const rockMat = new THREE.MeshStandardMaterial({ color: '#8d7f6a', roughness: 0.95, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const r = 0.08 + rand() * 0.42;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    const a = rand() * Math.PI * 2;
    const dist = 1.6 + rand() * 16;
    rock.position.set(Math.cos(a) * dist, r * 0.35, Math.sin(a) * dist);
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rock.scale.y = 0.55 + rand() * 0.4;
    rock.castShadow = true;
    rock.receiveShadow = true;
    env.add(rock);
  }

  // ----- dry grass tufts (crossed alpha cards) -----
  const grassTex = makeGrassTexture(THREE);
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1,
  });
  const cardGeo = new THREE.PlaneGeometry(0.55, 0.42);
  cardGeo.translate(0, 0.21, 0);
  const tuftCount = 420;
  const tufts = new THREE.InstancedMesh(cardGeo, grassMat, tuftCount * 2);
  tufts.receiveShadow = true;
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    let idx = 0;
    for (let i = 0; i < tuftCount; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 1.1 + Math.pow(rand(), 0.7) * 17;
      const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
      const sc = 0.6 + rand() * 1.1;
      const rot = rand() * Math.PI;
      for (let k = 0; k < 2; k++) {
        p.set(x, 0, z);
        e.set(0, rot + (k * Math.PI) / 2, 0);
        q.setFromEuler(e);
        s.set(sc, sc * (0.8 + rand() * 0.5), sc);
        m.compose(p, q, s);
        tufts.setMatrixAt(idx++, m);
      }
    }
  }
  env.add(tufts);

  // ----- acacia tree -----
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5d4630', roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#5a6b35', roughness: 1, flatShading: true });
  const tree = new THREE.Group();
  tree.position.set(-4.2, 0, -3.4);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 2.2, 8), trunkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  tree.add(trunk);
  for (let i = 0; i < 4; i++) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 1.3, 6), trunkMat);
    const a = (i / 4) * Math.PI * 2 + 0.4;
    branch.position.set(Math.cos(a) * 0.45, 2.3, Math.sin(a) * 0.45);
    branch.rotation.z = Math.cos(a) * 0.7;
    branch.rotation.x = -Math.sin(a) * 0.7;
    branch.castShadow = true;
    tree.add(branch);
  }
  // flat-topped canopy: several squashed spheres
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(1.1 - i * 0.12, 10, 8), leafMat);
    c.scale.set(1.5, 0.28, 1.5);
    c.position.set((rand() - 0.5) * 1.6, 2.95 + rand() * 0.25, (rand() - 0.5) * 1.6);
    c.castShadow = true;
    tree.add(c);
  }
  env.add(tree);

  // second, smaller tree for depth
  const tree2 = tree.clone();
  tree2.position.set(5.5, 0, -6.5);
  tree2.scale.setScalar(0.75);
  env.add(tree2);

  // ----- sky: big gradient dome -----
  const skyGeo = new THREE.SphereGeometry(60, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color('#7fb2d9') },
      mid: { value: new THREE.Color('#cfe3ee') },
      bot: { value: new THREE.Color('#e8d9b0') },
    },
    vertexShader: `
      varying vec3 vPos;
      void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vPos;
      void main(){
        float h = normalize(vPos).y;
        vec3 c = h > 0.25 ? mix(mid, top, smoothstep(0.25, 0.9, h))
                          : mix(bot, mid, smoothstep(-0.08, 0.25, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  env.add(sky);

  // ----- drifting dust motes -----
  const dustCount = 220;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 18;
    dustPos[i * 3 + 1] = 0.2 + rand() * 2.2;
    dustPos[i * 3 + 2] = (rand() - 0.5) * 18;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: '#e8d9b0', size: 0.035, transparent: true, opacity: 0.55, depthWrite: false })
  );
  env.add(dust);

  scene.add(env);
  return { env, dust, update(dt, t) {
    dust.rotation.y = t * 0.012;
    dust.position.x = Math.sin(t * 0.1) * 0.4;
  }};
}
