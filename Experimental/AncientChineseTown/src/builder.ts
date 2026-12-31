import { materials } from "./materials";
import * as T from "three";
import { offset, type P, type Town, rng } from "./plan";
export type Fabric = {
  p: P;
  y: number;
  a: number;
  w: number;
  h: number;
  color: number;
  cover: boolean;
};
function roof(peak: boolean, detail: boolean) {
  const pos: number[] = [],
    idx: number[] = [],
    colors: number[] = [];
  for (let side = 0; side < 4; side++) {
    const n = detail ? 105 : 10,
      m = detail ? 6 : 4,
      start = pos.length / 3;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const f = j / m,
          u = (i / n) * 2 - 1,
          k = peak ? 0.02 : 0.52,
          rib = detail && i % 3 === 0;
        const x = side % 2 ? 1 - f + k * f : (1 - f + f * k) * u,
          z = side % 2 ? u * (1 - f) : 1 - f;
        const y =
          0.38 * Math.pow(Math.abs(u), 4) * (1 - f) +
          0.14 * f +
          0.86 * f * f +
          (rib ? 0.038 : 0) +
          (Math.abs(u) === 1 ? 0.095 : 0);
        pos.push(
          (side >= 2 ? -1 : 1) * x * 0.5,
          y,
          (side === 1 || side === 2 ? -1 : 1) * z * 0.5,
        );
        const l = rib ? 1.24 : 0.84;
        colors.push(l, l, l);
        if (i * j) {
          const q = start + j * (n + 1) + i;
          idx.push(q - n - 2, q - n - 1, q, q - n - 2, q, q - 1);
        }
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function builder(town: Town, scene: T.Scene) {
  const r = rng(town.seed + 918),
    fabrics: Fabric[] = [],
    groups = new Map<
      string,
      {
        type: string;
        range: number;
        x: number;
        z: number;
        ms: number[];
        cs: number[];
      }
    >(),
    lod: { obj: T.Object3D; range: number; x: number; z: number }[] = [];
  let base: P = { x: 0, z: 0 },
    angle = 0,
    y0 = 0,
    range = 0;
  const geo: Record<string, T.BufferGeometry> = {
    box: new T.BoxGeometry(),
    post: new T.CylinderGeometry(0.5, 0.55, 1, 8),
    ball: new T.SphereGeometry(0.5, 6, 4),
    lamp: new T.SphereGeometry(0.5, 7, 5),
    roof: roof(false, true),
    spire: roof(true, true),
    leaf: new T.PlaneGeometry(),
    glow: new T.PlaneGeometry(),
  };
  const o = new T.Object3D(),
    c = new T.Color();
  function at(p: P, a = 0, y = town.height(p)) {
    base = p;
    angle = a;
    y0 = y;
    range = 0;
  }
  function draw(
    type: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    roll = 0,
    yaw = 0,
    tilt = 0,
  ) {
    const small = Math.max(w, h, d) < 1.45,
      cap =
        range ||
        ((type === "post" || type === "ball" || type === "box") && small
          ? 101
          : 0);
    const p = offset(base, angle, x, z),
      gx = Math.round(p.x / 36) * 36,
      gz = Math.round(p.z / 36) * 36,
      key = type + "_" + cap + "_" + gx + "_" + gz;
    let g = groups.get(key);
    if (!g) {
      g = { type, range: cap, x: gx, z: gz, ms: [], cs: [] };
      groups.set(key, g);
    }
    o.position.set(p.x, y0 + y, p.z);
    o.rotation.set(tilt, angle + yaw, roll, "YXZ");
    o.scale.set(w, h, d);
    o.updateMatrix();
    g.ms.push(...o.matrix.elements);
    c.setHex(col);
    g.cs.push(c.r, c.g, c.b);
  }
  const shape =
    (t: string) =>
    (...args: Parameters<typeof box>) =>
      draw(t, ...args);
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    roll = 0,
    yaw = 0,
    tilt = 0,
  ) {
    draw("box", x, y, z, w, h, d, col, roll, yaw, tilt);
  }
  function cloth(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: number,
    cover = false,
  ) {
    fabrics.push({
      p: offset(base, angle, x, z),
      y: y0 + y,
      a: angle,
      w,
      h,
      color,
      cover,
    });
  }
  function finish() {
    const { mat, leaf, glow } = materials(),
      tiles = new T.MeshLambertMaterial({
        side: T.DoubleSide,
        vertexColors: true,
      }),
      light = new T.MeshBasicMaterial();
    for (const g of groups.values()) {
      const isRoof = ["roof", "spire"].includes(g.type),
        obj = new T.InstancedMesh(
          geo[g.type],
          isRoof
            ? tiles
            : g.type === "leaf"
              ? leaf
              : g.type === "lamp"
                ? light
                : mat,
          g.ms.length / 16,
        );
      obj.instanceMatrix.array.set(g.ms);
      obj.instanceColor = new T.InstancedBufferAttribute(
        new Float32Array(g.cs),
        3,
      );
      obj.castShadow = g.range === 0 && g.type !== "lamp";
      obj.receiveShadow = true;
      scene.add(obj);
      if (g.type === "lamp") {
        const halo = new T.InstancedMesh(geo.glow, glow, obj.count);
        halo.instanceMatrix = obj.instanceMatrix;
        scene.add(halo);
        lod.push({ obj: halo, x: g.x, z: g.z, range: 102 });
      }
      if (g.range) lod.push({ obj, x: g.x, z: g.z, range: g.range });
      if (isRoof) {
        const far = new T.InstancedMesh(roofCache[g.type], tiles, obj.count);
        far.instanceMatrix = obj.instanceMatrix;
        far.instanceColor = obj.instanceColor;
        far.castShadow = true;
        far.receiveShadow = true;
        scene.add(far);
        lod.push(
          { obj, x: g.x, z: g.z, range: 69 },
          { obj: far, x: g.x, z: g.z, range: -69 },
        );
      }
    }
    groups.clear();
    return lod;
  }
  const roofCache: Record<string, T.BufferGeometry> = {
    roof: roof(false, false),
    spire: roof(true, false),
  };
  return {
    town,
    r,
    at,
    box,
    post: shape("post"),
    ball: shape("ball"),
    draw,
    cloth,
    fabrics,
    finish,
    detail: (v: number) => (range = v),
  };
}
export type Builder = ReturnType<typeof builder>;
