import { T, V, node, scene, grid, r, controls, camera } from "./stage.js?v=49";
import { car } from "./rexCars.js?v=34";
// HIPOPOTAMO/model.dae: indexed position, UV, source geometry ID and jaw weight.
const [file, weights, map] = await Promise.all([
  fetch("hippo.bin?v=52").then((x) => x.arrayBuffer()),
  fetch("hippo.weights?v=52")
    .then((x) => x.arrayBuffer())
    .then((b) => new Uint8Array(b)),
  new T.TextureLoader().loadAsync("hippo.jpg"),
]);
const count = new Uint32Array(file, 0, 1)[0],
  rest = new Float32Array(file, 4, count * 7),
  indices = new Uint32Array(file, 4 + count * 28);
const geometry = new T.BufferGeometry(),
  pos = new T.BufferAttribute(new Float32Array(count * 3), 3),
  uv = new T.BufferAttribute(new Float32Array(count * 2), 2),
  color = new T.BufferAttribute(new Float32Array(count * 3), 3);
scene.fog.density = 0.037;
map.colorSpace = T.SRGBColorSpace;
geometry.setIndex(new T.BufferAttribute(indices, 1));
geometry.setAttribute("position", pos);
geometry.setAttribute("uv", uv);
geometry.setAttribute("color", color);
const mats = [
  new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: 0.71 }),
  new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.46,
  }),
];
for (let start = 0, i = 3; i <= indices.length; i += 3) {
  const mapped = rest[indices[start] * 7 + 5] === 9;
  if (i === indices.length || mapped !== (rest[indices[i] * 7 + 5] === 9)) {
    geometry.addGroup(start, i - start, mapped ? 0 : 1);
    start = i;
  }
}
const model = new T.Mesh(geometry, mats);
model.scale.setScalar(0.057);
model.frustumCulled = false;
model.castShadow = true;
scene.add(model);
const smooth = T.MathUtils.smoothstep,
  { sin, cos, PI } = Math;
const rig = [];
if (weights.length !== count * 10) throw Error("Hippo mask mismatch");
for (let i = 0; i < count; i++) {
  const [x, y, z, u, v, id] = rest.subarray(i * 7, i * 7 + 7);
  uv.setXY(i, u, v);
  const c = new T.Color(
    id <= 6
      ? 0x160f0d
      : id <= 8
        ? 0x734541
        : id === 10 || id >= 42
          ? 0x9f4647
          : 0xffebc6,
  );
  color.setXYZ(i, c.r, c.g, c.b);
  const [head, snout, lower, front, back, tail, corner, chin, joint, toe] =
    Array.from(weights.subarray(i * 10, i * 10 + 10), (v) => v / 255);
  const rear = back > 0,
    leg = front + back;
  rig.push({
    x,
    y,
    z,
    lower,
    head,
    snout,
    corner,
    chin,
    joint,
    toe,
    ear: id === 7 ? 1 : id === 8 ? -1 : 0,
    tongue: id === 10,
    leg,
    index: (rear ? 2 : 0) + (z > 0 ? 1 : 0),
    tail,
  });
}
// Relative shape keys in model space, evaluated by the CPU skinning pass.
const lipKey = rig.map(({ corner, chin, z }) => [
  corner * 3.24 + chin * 0.85,
  -chin * 1.06,
  corner * z * 0.085,
]);
const tongueKey = rig.map(({ tongue, x }) => (tongue ? -(x + 31.5) * 0.55 : 0));
function mouthDrivers(open, biting) {
  const lift = (biting ? 0.49 : 0.61) * open;
  const gape = lift + (biting ? 0.75 : 0.8) * open;
  return {
    lift,
    gape,
    hingeShift: -8.1 * sin(lift),
    lip: smooth(open, 0.04, 1),
    tongue: smooth(open, 0.08, 0.94),
  };
}
const player = car(scene, 0xff9600);
player.scale.setScalar(1.44);
const water = new T.Mesh(
  new T.PlaneGeometry(38, 38, 110, 110).rotateX(-PI / 2),
  new T.MeshStandardMaterial({
    color: 0x359dab,
    transparent: true,
    opacity: 0.61,
    roughness: 0.26,
    side: T.DoubleSide,
    depthWrite: false,
    flatShading: true,
  }),
);
scene.add(water);
const waves = Array.from({ length: 13 }, () => {
  const ring = new T.Mesh(
    new T.RingGeometry(0.98, 1, 56).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      color: 0xd0ffff,
      transparent: true,
      depthWrite: false,
    }),
  );
  scene.add(ring);
  return ring;
});
const labels = [
  "Idle",
  "Walk",
  "Charge",
  "Gape",
  "Bite",
  "Water entry",
  "River walk",
  "Drive rover",
];
let mode,
  t,
  run = true,
  rate = 1,
  last = performance.now(),
  damage = 0,
  cool = 0,
  angle = 0,
  attack = -10,
  distance = 0;
const keys = new Set();
addEventListener("keydown", (e) => keys.add(e.code));
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
function view(side = false) {
  controls.target.set(mode === 7 ? -1.3 : mode === 4 ? -0.85 : 0, 0.78, 0);
  camera.position
    .copy(controls.target)
    .add(
      (side ? new V(0, 0.47, 6.2) : new V(-3.9, 1.52, 5.23)).multiplyScalar(
        Math.max(1, 1.52 / camera.aspect),
      ),
    );
  controls.update();
}
function btn(text, fn) {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  buttons.append(b);
}
function select(i) {
  mode = i;
  t = distance = damage = angle = cool = 0;
  attack = -10;
  run = true;
  seek.hidden = i === 7;
  seek.max = i === 5 ? 1200 : 600;
  play.textContent = "Ⅱ Pause";
  player.position.set(-3.38, 0.012, 0);
  player.rotation.set(0, 0, 0);
  player.scale.setScalar(1.44);
  [...buttons.children].forEach((b, j) => b.classList.toggle("on", j === i));
  view();
}
labels.forEach((l, i) => btn(l, () => select(i)));
btn("Side", () => view(true));
btn("Perspective", () => view());
btn("Jaws", () => {
  controls.target.set(-1.47, 0.76, 0);
  camera.position.set(-2.93, 1.24, 1.98);
  controls.update();
});
play.onclick = () => {
  run = !run;
  play.textContent = run ? "Ⅱ Pause" : "▶ Play";
};
speed.onclick = () => {
  rate = rate === 1 ? 0.25 : 1;
  speed.textContent = rate + "×";
};
seek.oninput = () => {
  if (run) play.click();
  t = seek.value / 100;
};
select(4);
function update(dt) {
  const live = mode === 7,
    river = mode === 5 || mode === 6,
    charge = mode === 2;
  const depth = mode === 6 ? 1 : mode === 5 ? smooth(t, 1.2, 7) : 0;
  let speed = charge ? 2.4 : mode === 1 ? 1.08 : river ? 0.95 : 0;
  const p = player.position;
  if (live && dt) {
    angle += dt * 2.45 * (keys.has("KeyA") - keys.has("KeyD"));
    const drive = 2.6 * (keys.has("KeyW") - keys.has("KeyS"));
    p.x -= drive * cos(angle) * dt;
    p.z += drive * sin(angle) * dt;
    player.rotation.y = angle;
    const range = Math.hypot(p.x + 1.84, p.z);
    cool -= dt;
    if (range < 0.43 && cool <= 0) {
      attack = t;
      cool = 2.1;
      damage = 0;
    }
    speed = range > 0.31 && t - attack > 1.9 ? 1.54 : 0;
    p.x = T.MathUtils.clamp(p.x + dt * speed, -4, -1.7);
    p.z = T.MathUtils.clamp(p.z, -2, 2);
    distance += dt * speed;
  }
  const u = live ? t - attack : t - 1.65;
  const pulse = (a, b, c, d) => smooth(u, a, b) - smooth(u, c, d);
  const biting = mode === 4 || live;
  const open =
    mode === 3
      ? pulse(-1.45, 0.3, 2.3, 3.9)
      : biting
        ? pulse(0, 0.55, 0.66, 0.83) + 0.19 * pulse(0.66, 0.83, 1.51, 1.74)
        : 0;
  const thrust = biting ? pulse(0.37, 0.78, 1.09, 1.62) : 0;
  const travel = live ? distance : t * speed,
    cycle = travel / (charge ? 1.2 : river ? 0.95 : 1.08),
    phase = cycle * 2 * PI;
  grid.position.x = travel % 0.4;
  const moving = speed > 0,
    stance = charge ? 0.43 : river ? 0.54 : 0.64;
  // Diagonal bipeds alternate, with overlap at slow speeds and suspension at speed.
  // A continuous centre-of-mass arc peaks between diagonal supports.
  // Suspension comes from the two feet leaving stance, not a root offset.
  const air = moving ? depth * 2.3 * Math.max(0, -cos(phase)) : 0;
  const bob =
    (charge
      ? 0.51 * cos(phase * 2 + 0.44) - 0.14
      : moving
        ? -0.31 * cos(phase * 2 - 1.05)
        : 0.084 * sin(PI * t)) +
    air -
    1.08 * thrust;
  const sway = moving ? 0.38 * sin(phase) : 0;
  const feet = Array.from({ length: 4 }, (_, i) => {
    if (!moving) return { dx: 0, lift: 0, roll: 0, knee: 0 };
    const q =
      (cycle + [0, 0.5, 0.5, 0][i] + (i >= 2 && !charge ? 0.035 : 0)) % 1;
    const f = Math.max(0, (q - stance) / (1 - stance)),
      swing = sin(PI * f) ** 2;
    const dx = moving
      ? ((q - stance / 2 - smooth(f, 0, 1)) *
          (charge ? 1.2 : river ? 0.95 : 1.08)) /
        0.057
      : 0;
    return {
      dx,
      lift: swing * (charge ? 2.22 : 1.57) + air,
      roll: (charge ? 0.21 : 0.29) * sin(2 * PI * f) * sin(PI * f),
      knee: (i < 2 ? 1 : -1) * swing * 1.86,
    };
  });
  const { lift, gape, hingeShift, lip, tongue } = mouthDrivers(open, biting);
  const pitch =
    -lift -
    0.22 * depth +
    0.12 * thrust +
    0.024 * cos(t * PI * 2) +
    (charge
      ? 0.075 + 0.017 * sin(phase * 2 - 0.48)
      : moving
        ? 0.021 * sin(phase * 2)
        : 0);
  const yaw = live
    ? T.MathUtils.clamp(p.z * 0.77, -0.49, 0.49)
    : 0.048 * sin((t * PI) / 3);
  const shift = -3.4 * thrust;
  const jawAngle = pitch + gape;
  // Forward glide of the mandible, shared with the incisor grip point.
  const slide = (biting ? 2.35 : 3.1) * open;
  const ears = [0, 1].map((side) => {
    const u = (t + (side ? 4.52 : 5.12)) % 3;
    const flick =
      sin(PI * Math.min(1, u / 0.54)) ** 2 * sin((PI * 4 * u) / 0.54);
    return (
      0.86 * flick + 0.12 * sin(2 * PI * t + side) + 0.32 * open + 0.64 * depth
    );
  });
  const jawX =
    (-24.6 +
      shift +
      hingeShift -
      slide -
      7.4 * cos(jawAngle) +
      4 * sin(jawAngle)) *
    0.057;
  const jawY =
    (11.2 +
      bob -
      7.4 * sin(jawAngle) -
      4 * cos(jawAngle) +
      0.12 * open -
      1.37 * thrust) *
    0.057;
  for (let i = 0; i < count; i++) {
    const {
      x,
      y,
      z,
      head,
      leg,
      index,
      lower,
      tail,
      snout,
      corner,
      chin,
      joint,
      toe,
    } = rig[i];
    let X = x + shift,
      Y = y + bob,
      Z = z + sway;
    if (head) {
      // The nose bridge, eyes and upper teeth share one rigid skull driver.
      const mandible = lower * snout;
      const a = pitch + mandible * gape;
      // Rotate each ear about its own root before applying skull motion.
      const ear = rig[i].ear,
        angle = ear ? ears[ear > 0 ? 1 : 0] : 0;
      const h = y - 21.08,
        lateral = z - ear * 4.09;
      const drop = ear ? h * (cos(angle) - 1) - ear * lateral * sin(angle) : 0;
      const spread = ear
        ? ear * h * sin(angle) + lateral * (cos(angle) - 1)
        : 0;
      const dx = x + 24.6,
        dy = y - 11.2 + drop + tongueKey[i] * tongue,
        rx = cos(a) * dx - sin(a) * dy - slide * mandible;
      Z += spread * cos(yaw);
      X += spread * sin(yaw);
      X += head * (hingeShift + rx * cos(yaw) + sin(yaw) * z - dx);
      Y +=
        head *
        (sin(a) * dx +
          cos(a) * dy -
          (y - 11.2) +
          (biting ? 0.12 : 2.12) * open +
          1.65 * depth -
          1.37 * thrust);
      X += lipKey[i][0] * lip;
      Y += lipKey[i][1] * lip;
      Z += lipKey[i][2] * lip;
      Z += head * (-rx * sin(yaw) + (cos(yaw) - 1) * z);
    }
    if (leg) {
      const f = feet[index],
        ankle = index >= 2 ? 21.5 : -9.5;

      X +=
        leg *
        (f.dx * (1 - 0.43 * joint) +
          f.knee * joint -
          shift -
          (y - 1) * f.roll * toe);
      Y +=
        leg *
        (f.lift -
          bob +
          (x - ankle) * f.roll * toe +
          (index >= 2 ? -0.69 : -0.028));
      Z -= leg * sway;
    }
    if (tail) Z += tail * sin(t * PI * 3 + (x - 28) * 0.34) * 1.42;
    pos.setXYZ(i, X, Y + 0.145, Z);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  player.visible = biting;
  if (mode === 4) {
    p.set(
      -2.82 + 0.63 * smooth(u, -1.65, 0.63) - 0.63 * smooth(u, 1.45, 2.1),
      0.012,
      0,
    );
    // Seat the car across the lower incisors through the clamp and lift.
    const grip = pulse(0.58, 0.78, 1.42, 1.93);
    p.x += (jawX - p.x) * grip;
    p.y += Math.max(0, jawY) * grip + 0.29 * pulse(1.44, 1.65, 1.66, 1.99);
    player.rotation.y = 1.35 * smooth(u, -1.65, 0.66);
    player.rotation.z = -0.18 * grip;
    player.scale.y = 1.44 - 0.86 * pulse(0.72, 0.85, 2, 3.74);
  }
  if (live) {
    if (!damage && u >= 0.72 && u < 0.94 && Math.hypot(p.x + 1.9, p.z) < 0.52) {
      damage = 1;
    }
    if (damage && dt) {
      if (u < 1.44) {
        p.x += (jawX - p.x) * Math.min(1, dt * 24);
        p.y = Math.max(0.012, jawY);
        p.z *= Math.exp(-12 * dt);
      } else if (u < 1.91) {
        p.x -= dt * 2.7;
        p.y = Math.max(0.012, p.y - dt * 1.15);
      } else p.y = 0.012;
    }
    player.scale.y = damage ? 0.69 : 1.44;
  }
  water.visible = river;
  water.position.set(
    mode === 6 ? 0 : Math.min(-0.8, -22 + travel),
    1.18 * depth + 0.014,
    0,
  );
  if (river) {
    const a = water.geometry.attributes.position;
    for (let i = 0; i < a.count; i++)
      a.setY(i, 0.014 * sin(a.getX(i) * 6 + t * 3) * cos(a.getZ(i) * 4 + t));
    a.needsUpdate = true;
    water.geometry.computeVertexNormals();
  }
  waves.forEach((m, i) => {
    const f = (t * 0.86 + i / 13) % 1;
    m.visible = river && depth > 0.03;
    m.position.set(
      -1.46 + f * 3.38,
      water.position.y + 0.018,
      (i % 2 ? 1 : -1) * 0.37,
    );
    m.scale.setScalar(0.08 + 0.74 * f);
    m.material.opacity = 0.42 * (1 - f);
  });
  state.textContent =
    labels[mode].toUpperCase() +
    " / " +
    (live ? (damage ? "BITTEN · " : "") + "WASD" : t.toFixed(2) + " S");
}
r.setAnimationLoop((now) => {
  const dt = run ? Math.min(0.07, (now - last) * 0.001) * rate : 0;
  last = now;
  t += dt;
  if (mode !== 7) t %= seek.max / 100;
  seek.value = t * 100;
  update(dt);
  controls.update();
  r.render(scene, camera);
});
