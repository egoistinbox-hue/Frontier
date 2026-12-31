import * as T from "three";
import { builder } from "./builder";
import { buildings, wood, red, gold } from "./buildings";
import { terrain, deck } from "./terrain";
import { fabrics } from "./cloth";
import { offset, mix, plan, type Edge, type Node, type P } from "./plan";
export type State = {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  blocked: number;
  turn: string;
  distance: number;
};
export function nextRoad(node: Node, edge: Edge, blocked: Edge, steer: number) {
  const prev = edge.a === node ? edge.b : edge.a,
    ang = Math.atan2(node.z - prev.z, node.x - prev.x);
  const options = node.edges
    .filter((f) => f !== blocked && f !== edge)
    .map((f) => {
      const n = f.a === node ? f.b : f.a,
        a = Math.atan2(n.z - node.z, n.x - node.x) - ang;
      return { f, n, a: Math.atan2(Math.sin(a), Math.cos(a)) };
    });
  options.sort((a, b) => a.a - b.a);
  const index =
    steer < 0
      ? 0
      : steer > 0
        ? options.length - 1
        : options.length === 3
          ? 1
          : options.length === 2 &&
              Math.abs(options[0].a) > Math.abs(options[1].a)
            ? 1
            : 0;
  return options[index] || { f: edge, n: prev, a: Math.PI };
}
function cart() {
  const g = new T.Group();
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshLambertMaterial({ color }),
    );
    m.position.set(x, y, z);
    g.add(m);
  }
  part(0, 0.57, 0, 1.43, 0.24, 2.1, wood);
  part(0, 0.85, 0.99, 1.46, 0.55, 0.13, red);
  part(0, 1.14, 0.99, 1.55, 0.08, 0.16, gold);
  for (const s of [-1, 1]) {
    part(s * 0.67, 0.92, 0, 0.13, 0.61, 2, red);
    part(s * 0.67, 1.22, 0, 0.17, 0.075, 2, gold);
    part(s * 0.48, 0.57, -1.8, 0.09, 0.09, 2, wood);
    for (const t of [-1, 1]) {
      const wheel = new T.Mesh(
        new T.TorusGeometry(0.43, 0.078, 6, 24),
        new T.MeshLambertMaterial({ color: wood }),
      );
      wheel.rotation.y = 1.57;
      wheel.position.set(0.82 * s, 0.49, t * 0.59);
      g.add(wheel);
      for (let i = 0; i < 4; i++) {
        part(0.82 * s, 0.49, t * 0.59, 0.08, 0.85, 0.047, gold);
        g.children.at(-1)!.rotation.x = i * 0.785;
      }
    }
  }
  return g;
}
function horse(parent: T.Group) {
  const body = new T.Group(),
    legs: T.Group[] = [];
  parent.add(body);
  body.position.set(0, 0, -2.44);
  const hide = 0x894029,
    mane = 0x271712;
  function volume(
    group: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    rot = 0,
  ) {
    const m = new T.Mesh(
      new T.SphereGeometry(0.5, 12, 8),
      new T.MeshLambertMaterial({ color }),
    );
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.x = rot;
    group.add(m);
  }
  volume(body, 0, 1.22, 0, 0.82, 0.83, 1.84, hide);
  volume(body, 0, 1.61, -0.76, 0.51, 1.31, 0.65, hide, -0.51);
  volume(body, 0, 1.71, -0.59, 0.25, 1.25, 0.52, mane, -0.51);
  volume(body, 0, 2.09, -1.15, 0.42, 0.56, 0.83, hide, -0.43);
  volume(body, 0, 1.97, -1.46, 0.35, 0.33, 0.44, mane);
  volume(body, 0, 0.94, 0.97, 0.23, 1.29, 0.32, mane, -0.26);
  volume(body, 0, 1.25, 0, 0.85, 0.87, 0.41, red);
  volume(body, 0, 1.27, 0.01, 0.88, 0.89, 0.17, gold);
  for (const s of [-1, 1]) {
    volume(body, s * 0.14, 2.39, -1.04, 0.13, 0.39, 0.15, hide);
    volume(body, s * 0.198, 2.16, -1.21, 0.07, 0.08, 0.1, mane);
    for (const t of [-1, 1]) {
      const leg = new T.Group();
      body.add(leg);
      legs.push(leg);
      leg.position.set(0.23 * s, 1.2, 0.58 * t);
      volume(leg, 0, -0.27, 0, 0.29, 0.82, 0.35, hide);
      volume(leg, 0, -0.81, 0, 0.14, 0.74, 0.17, hide);
      volume(leg, 0, -1.1, 0, 0.21, 0.23, 0.29, mane);
    }
  }
  return (dist: number) => {
    body.position.y = 0.027 * Math.sin(dist * 4);
    legs.forEach(
      (leg, i) =>
        (leg.rotation.x =
          Math.sin(dist * 2.6) * (i === 0 || i === 3 ? 0.48 : -0.48)),
    );
  };
}
export function world(
  canvas: HTMLCanvasElement,
  seed: number,
  update: (s: State) => void,
) {
  const town = plan(seed),
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    }),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.08, 680);
  const gl = renderer.getContext(),
    ext = gl.getExtension("WEBGL_debug_renderer_info"),
    software =
      ext &&
      /swiftshader|llvmpipe/i.test(
        gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      );
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = software ? T.BasicShadowMap : T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const sun = new T.DirectionalLight(0xffdda3, 3.12),
    skyLight = new T.HemisphereLight(0xfff1e2, 0xe8bda4, 1.17);
  scene.add(sun, skyLight, sun.target);
  sun.position.set(-74, 88, -85);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -120,
    right: 120,
    top: 125,
    bottom: -125,
    far: 350,
  });
  sun.shadow.normalBias = 0.069;
  sun.shadow.bias = -0.00024;
  scene.background = new T.Color(0xffdbad);
  scene.fog = new T.FogExp2(0xffd5aa, 0.0063);
  let dirty = true;
  const tex = new T.TextureLoader().load("/horizon.jpg", () => {
    dirty = true;
  });
  tex.colorSpace = T.SRGBColorSpace;
  const sky = new T.Mesh(
    new T.PlaneGeometry(1050, 350),
    new T.MeshBasicMaterial({ map: tex, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -10;
  scene.add(sky);
  const b = builder(town, scene);
  buildings(b);
  const water = terrain(b, scene),
    lod = b.finish(),
    simulate = fabrics(scene, b.fabrics);
  const racer = cart(),
    block = cart(),
    stride = horse(racer);
  scene.add(racer, block);
  const lamp = new T.PointLight(0xff972c, 14, 8);
  scene.add(lamp);
  let mode = 0,
    district = 0,
    yaw = 0,
    pitch = 0.28,
    radius = 75,
    wind = 1,
    speed = 0,
    total = 0,
    time = 0,
    steer = 0,
    blocked = 0,
    edge: Edge,
    from: Node,
    t = 0,
    turn = "",
    drag = false,
    px = 0,
    py = 0,
    shadowX = 0,
    shadowZ = 0,
    focus = { x: 0, z: 0 },
    quality = 1;
  const keys = new Set<string>(),
    V = new T.Vector3();
  function resize() {
    dirty = true;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 72 : 55;
    camera.updateProjectionMatrix();
  }
  function jump(m: number, i: number) {
    dirty = true;
    mode = m;
    camera.near = m === 2 ? 1.9 : 0.08;
    camera.updateProjectionMatrix();
    district = i;
    const n = town.districts[i];
    focus = i ? { ...n } : { x: town.rows[6].x + 3, z: 32 };
    yaw = i ? -0.46 : 0.075;
    pitch = i ? 0.43 : 0.26;
    radius = i ? 58 : 76;
    speed = total = t = steer = 0;
    racer.visible = m === 2;
    from = n;
    edge = n.edges.reduce((a, e) => (e.a.z + e.b.z < a.a.z + a.b.z ? e : a));
    blocked = town.edges.findIndex((e) => e !== edge && e.a.i === 34);
    if (blocked < 0) blocked = 0;
    if (m === 1) {
      camera.position.set(n.x, town.height(n) + 1.84, n.z);
      pitch = 0;
      const p = edge.a === n ? edge.b : edge.a;
      yaw = Math.atan2(p.x - n.x, n.z - p.z);
    }
  }
  function interior(i: number) {
    jump(1, i);
    const n = town.districts[i];
    const near = town.lots
      .filter((l) => town.near(l) === i && l.kind !== "pagoda")
      .sort(
        (a, b) =>
          Math.hypot(a.x - n.x, a.z - n.z) - Math.hypot(b.x - n.x, b.z - n.z),
      )[0];
    if (!near) return;
    const p = offset(near, near.a, 0, near.d * 0.43);
    camera.position.set(p.x, town.height(near) + 2.09, p.z);
    yaw = -near.a;
    pitch = 0.12;
  }
  function pointer(e: PointerEvent) {
    drag = true;
    px = e.clientX;
    py = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!drag) return;
    dirty = true;
    yaw -= (e.clientX - px) * 0.005;
    pitch = T.MathUtils.clamp(
      pitch + (e.clientY - py) * 0.004 * (mode ? 1 : -1),
      mode ? -1.43 : 0.065,
      1.53,
    );
    px = e.clientX;
    py = e.clientY;
  }
  function up() {
    drag = false;
  }
  function wheel(e: WheelEvent) {
    dirty = true;
    if (!mode)
      radius = T.MathUtils.clamp(radius * Math.exp(e.deltaY * 0.001), 9, 230);
    else if (mode === 1) camera.translateZ(e.deltaY * 0.012);
  }
  function key(code: string, down: boolean) {
    dirty = true;
    if (down) {
      keys.add(code);
      if (code === "KeyA" || code === "ArrowLeft") steer = -1;
      if (code === "KeyD" || code === "ArrowRight") steer = 1;
      if (code === "KeyR") jump(mode, district);
    } else keys.delete(code);
  }
  const kd = (e: KeyboardEvent) => {
      if (!(e.target instanceof HTMLInputElement)) key(e.code, true);
    },
    ku = (e: KeyboardEvent) => key(e.code, false),
    blur = () => keys.clear();
  canvas.onpointerdown = pointer;
  canvas.onpointermove = move;
  canvas.onpointerup = canvas.onpointercancel = up;
  canvas.onwheel = wheel;
  window.addEventListener("keydown", kd);
  window.addEventListener("keyup", ku);
  window.addEventListener("blur", blur);
  window.addEventListener("resize", resize);
  resize();
  jump(0, 0);
  const on = (...codes: string[]) => Number(codes.some((k) => keys.has(k)));
  let reduced = false,
    rendered = 0,
    last = performance.now(),
    lastReport = -1,
    frame = 0,
    closure = 0,
    acc = 0;
  function tick(now: number) {
    const dt = Math.min(0.09, (now - last) / 1000);
    last = now;
    time += dt;
    water.value = time;
    if (
      software &&
      !dirty &&
      !keys.size &&
      !speed &&
      !reduced &&
      now - rendered < 5200
    ) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const moving = !!(drag || keys.size || speed);
    if (software && reduced !== moving) {
      reduced = moving;
      resize();
      if (moving) renderer.setPixelRatio(0.52);
    }
    dirty = false;
    rendered = now;
    const forward = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown"),
      side = on("KeyD", "ArrowRight") - on("KeyA", "ArrowLeft"),
      co = Math.cos(yaw),
      si = Math.sin(yaw),
      pos = camera.position;
    if (time - closure > 23) {
      closure = time;
      do {
        blocked = (blocked + 17) % town.edges.length;
      } while (town.edges[blocked] === edge);
    }
    const obstacle = town.edges[blocked],
      center = mix(obstacle.a, obstacle.b, 0.5);
    block.position.set(center.x, deck(town, obstacle, 0.5), center.z);
    block.rotation.y = obstacle.angle;
    block.scale.z = obstacle.w * 0.41;
    if (mode === 2) {
      speed = T.MathUtils.clamp(
        speed + dt * (forward > 0 ? 8 : forward < 0 ? -15 : -2.8),
        0,
        22,
      );
      if (on("Space")) speed = 0;
      if (forward < 0 && speed === 0 && t > 0.001) {
        from = edge.a === from ? edge.b : edge.a;
        t = 1 - t;
        speed = 1.8;
        keys.delete("KeyS");
        keys.delete("ArrowDown");
      }
      total += speed * dt;
      t += (speed * dt) / edge.len;
      let end = edge.a === from ? edge.b : edge.a;
      const choice = nextRoad(end, edge, obstacle, side || steer);
      turn =
        Math.abs(choice.a) > 2.75
          ? "U-turn"
          : choice.a < -0.55
            ? "Left"
            : choice.a > 0.55
              ? "Right"
              : "Straight";
      if (t >= 1) {
        t = ((t - 1) * edge.len) / choice.f.len;
        from = end;
        end = choice.n;
        edge = choice.f;
        steer = 0;
      }
      const p = mix(from, end, t),
        y = deck(town, edge, edge.a === from ? t : 1 - t);
      yaw = Math.atan2(end.x - from.x, from.z - end.z);
      racer.position.set(p.x, y, p.z);
      racer.rotation.y = -yaw;
      stride(total);
      V.set(p.x - 5.75 * Math.sin(yaw), y + 3.8, p.z + 5.75 * Math.cos(yaw));
      pos.lerp(V, dt > 0.0 ? 1 - Math.exp(-dt * 17) : 1);
      if (!total || pos.distanceTo(V) > 5) pos.copy(V);
      camera.lookAt(p.x + Math.sin(yaw) * 3, y + 0.93, p.z - Math.cos(yaw) * 3);
    } else {
      const v = dt * (mode ? (on("ShiftLeft") ? 12 : 4) : radius * 0.44),
        p = mode ? pos : focus;
      p.x += (forward * si + side * co) * v;
      p.z += (side * si - forward * co) * v;
      if (!mode) {
        focus.x = T.MathUtils.clamp(focus.x, -145, 145);
        focus.z = T.MathUtils.clamp(focus.z, -157, 128);
        pos.set(
          focus.x - radius * si * Math.cos(pitch),
          3.8 + radius * Math.sin(pitch),
          focus.z + radius * co * Math.cos(pitch),
        );
      } else {
        pos.y += v * (on("KeyE") - on("KeyQ"));
        pos.y = Math.max(town.height(pos) + 0.7, pos.y);
      }
      camera.rotation.set(-pitch, -yaw, 0, "YXZ");
    }
    (scene.fog as T.FogExp2).density =
      0.0063 * Math.min(1, 42 / Math.max(1, pos.y));
    const a = yaw;
    sky.rotation.y = -a;
    sky.position.set(
      pos.x + 295 * Math.sin(a) + 66 * Math.cos(a),
      pos.y + 17,
      pos.z - 295 * Math.cos(a) + 66 * Math.sin(a),
    );
    lamp.position.copy(pos);
    lamp.visible = !!mode;
    const target = mode ? pos : focus;
    if (Math.hypot(target.x - shadowX, target.z - shadowZ) > 43) {
      shadowX = target.x;
      shadowZ = target.z;
      sun.position.set(shadowX - 74, 88, shadowZ - 85);
      sun.target.position.set(shadowX, 0, shadowZ);
      renderer.shadowMap.needsUpdate = true;
    }
    for (const l of lod) {
      const near =
        (l.x - pos.x) ** 2 + (l.z - pos.z) ** 2 + pos.y ** 2 <
        l.range * l.range;
      l.obj.visible = l.range > 0 ? near : !near;
    }
    acc += dt;
    while (acc > 1 / 45) {
      simulate(pos, time, wind);
      acc -= 1 / 45;
    }
    renderer.render(scene, camera);
    if (software || time - lastReport > 0.1) {
      const p: P = mode === 2 ? racer.position : mode ? pos : focus;
      update({ x: p.x, z: p.z, yaw, speed, blocked, turn, distance: total });
      lastReport = time;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return {
    town,
    jump,
    key,
    interior,
    settings: (w: number, q: number) => {
      dirty = true;
      wind = w;
      if (quality !== q) {
        quality = q;
        resize();
      }
    },
    destroy: () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", blur);
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      sun.shadow.dispose();
      tex.dispose();
      renderer.dispose();
    },
  };
}
