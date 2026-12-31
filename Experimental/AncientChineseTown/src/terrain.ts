import * as T from "three";
import { offset, mix, dist, type Edge, type Town } from "./plan";
import type { Builder } from "./builder";
import { wood, red, gold, stone } from "./buildings";
export function deck(town: Town, e: Edge, t: number) {
  return (
    town.height(mix(e.a, e.b, t)) +
    0.065 +
    (e.bridge
      ? Math.sin(Math.max(0, Math.min(1, (t - 0.14) / 0.72)) * Math.PI) ** 2 *
        1.86
      : 0)
  );
}
export function terrain(b: Builder, scene: T.Scene) {
  const { at, box, post, draw, detail, r, town } = b,
    { rows } = town;
  const verts: number[] = [],
    cols: number[] = [],
    c = new T.Color();
  for (const s of [-1, 1])
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1],
        p = rows[i],
        L = dist(a, p),
        ang = Math.atan2(p.x - a.x, p.z - a.z);
      at(mix(a, p, 0.5), ang, 0);
      box(s * 8.42, -1, 0, 0.88, 2.22, L + 1, stone);
      for (let n = 0; n < L; n += 1.35) {
        const z = n - L / 2;
        box(s * 8.27, 0.15, z, 1.07, 0.26, 1.32, 0xbda88c);
        if (n > 4 && n < L - 4) {
          post(s * 8.25, 0.61, z, 0.14, 1.14, 0.14, wood);
          box(s * 8.25, 1.02, z, 0.11, 0.1, 1.36, wood);
          if (Math.round(n / 1.35) % 4 === 0) {
            post(s * 8.25, 1.43, z, 0.12, 1.7, 0.12, wood);
            draw("lamp", s * 8.25, 2, z, 0.43, 0.58, 0.43, 0xff4813);
            box(s * 8.25, 2.35, z, 0.46, 0.09, 0.46, wood);
          }
        }
      }
      for (let k = 0; k < 50; k++)
        for (let j = 0; j < 7; j++) {
          c.setHex(r() < 0.5 ? 0x9b885f : 0xa6906b);
          for (const [u, v] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 0],
            [1, 1],
            [0, 1],
          ]) {
            const q = mix(a, p, (j + v) / 7);
            q.x += s * (8 + 4 * (k + u));
            verts.push(q.x, town.height(q) - 0.05, q.z);
            cols.push(c.r, c.g, c.b);
          }
        }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  const ground = new T.Mesh(
    g,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  const bounds = new T.Mesh(
    new T.PlaneGeometry(1300, 1300),
    new T.MeshLambertMaterial({ color: 0x797844 }),
  );
  bounds.rotation.x = -Math.PI / 2;
  bounds.position.y = -1.28;
  scene.add(bounds);
  const water = new T.Mesh(
    new T.PlaneGeometry(50, 920),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
      fragmentShader: `varying vec3 world;uniform float time;
 float noise(vec2 p){return fract(sin(dot(floor(p),vec2(13.14,64.56)))*4516.37);}
 void main(){vec3 v=normalize(world-cameraPosition);vec2 p=world.xz*vec2(1.,7.);float n=noise(p+sin(time+p.y*.05))*.5+.5*noise(p*2.-time*.27);float sun=pow(max(0.,1.-abs(v.x+.19+(n-.5)*.54)),10.);vec3 col=mix(vec3(.012,.16,.21),vec3(.85,.74,.56),pow(1.+v.y,2.)*.86+n*.19);gl_FragColor=vec4(col+vec3(1.,.78,.43)*sun*(.32+pow(n,6.)*5.),1.);}`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.12;
  scene.add(water);
  for (const e of town.edges) {
    const { len: L, w, angle, a, bridge } = e;
    at(a, angle, 0);
    const steps = Math.ceil(L / (bridge ? 0.55 : 2.3));
    const d = L / steps;
    const shade = town.near(a) === 2 ? 0xb69c75 : 0xa29a8a;
    for (let i = 0; i < steps; i++) {
      const x = (i + 0.5) * d,
        y = deck(town, e, x / L),
        slope = Math.atan2(
          deck(town, e, (i + 1) / steps) - deck(town, e, i / steps),
          d,
        );
      box(
        x,
        y - (bridge ? 0.34 : 0.23),
        0,
        d * 1.05,
        bridge ? 0.68 : 0.44,
        w,
        bridge ? 0x847767 : shade,
        slope,
      );
      if (bridge) {
        if (x < 3.55 || x > L - 3.55) continue;
        for (const s of [-1, 1]) {
          box(x, y + 0.06, s * w * 0.49, d * 1.1, 0.27, 0.29, stone, slope);
          box(x, y + 1, s * w * 0.49, d * 1.1, 0.12, 0.14, red, slope);
          box(x, y + 0.51, s * w * 0.49, d * 1.1, 0.08, 0.1, red, slope);
          post(x, y + 0.56, s * w * 0.49, 0.1, 1, 0.1, wood);
          if (i % 4 === 0) {
            post(x, y + 0.6, s * w * 0.49, 0.23, 1.35, 0.23, red);
            draw("ball", x, y + 1.31, s * w * 0.49, 0.28, 0.32, 0.28, gold);
          }
          if (x < L * 0.26 || x > L * 0.74)
            box(x, y - 1.68, s * (w / 2 - 0.36), d * 1.1, 3, 0.68, stone);
        }
      } else {
        detail(41);
        for (let j = 0; j < 4; j++)
          for (const s of [-1, 1])
            box(
              x + s * d * 0.245,
              y + 0.002 + r() * 0.012,
              ((j - 1.5) * w) / 4,
              d * 0.478,
              0.048,
              w / 4 - 0.032,
              r() < 0.48 ? shade : shade - 0x0c0b0a,
              slope,
            );
        detail(0);
      }
    }
    if (!bridge && r() < 0.081) {
      const y = deck(town, e, 0.5);
      for (const s of [-1, 1]) {
        post(L / 2, y + 2.5, (s * w) / 2, 0.43, 5, 0.43, red);
        post(L / 2, y + 0.5, (s * w) / 2, 0.69, 1, 0.69, stone);
        draw(
          "lamp",
          L / 2,
          y + 3.38,
          s * (w / 2 - 0.58),
          0.49,
          0.76,
          0.49,
          0xff4512,
        );
      }
      box(L / 2, y + 4.6, 0, 0.48, 1, w + 2, red);
      draw("roof", L / 2, y + 5, 0, w + 3, 1.44, 3.8, 0x374549, 0, Math.PI / 2);
    }
  }
  const bankTrees = [];
  for (let i = 1; i < rows.length; i++)
    for (const s of [-1, 1]) {
      const a = rows[i - 1],
        p = rows[i],
        ang = Math.atan2(p.x - a.x, p.z - a.z);
      if (r() < 0.73) {
        const q = offset(mix(a, p, 0.35 + r() * 0.35), ang, s * (5 + r()), 0);
        at(q, ang, -0.96);
        box(0, 0, 0, 1.56, 0.41, 6.23, wood);
        for (const t of [-1, 1]) {
          box(0.76 * t, 0.31, 0, 0.14, 0.53, 6.5, wood);
          box(0, 0.18, 3.46 * t, 1.54, 0.41, 1, 0.0 + wood, 0, 0, -0.41 * t);
          box(0.74 * t, 0.65, 0, 0.13, 0.073, 6.4, 0xac5d27);
        }
        for (let j = 0; j < 10; j++)
          box(0, 0.24, j * 0.58 - 2.6, 1.43, 0.07, 0.54, 0x9b5d34);
        for (let j = -4; j <= 4; j++)
          box(
            Math.sin(j * 0.35) * 0.87,
            0.65 + Math.cos(j * 0.35) * 1.18,
            -0.64,
            0.36,
            0.13,
            2.75,
            0xd2944a,
            -j * 0.35,
          );
        post(0, 1.25, 2, 0.08, 1.98, 0.08, wood);
        draw("lamp", 0, 1.92, 2, 0.39, 0.58, 0.39, 0xff511b);
      }
      for (const v of [0.22, 0.77]) {
        const q = offset(mix(a, p, v), ang, s * 8.94, 0);
        bankTrees.push(q);
        at(q, ang, 0);
        box(0, 0.32, 0, 1.28, 0.64, 1.26, stone);
      }
      const q = offset(mix(a, p, 0.5), ang, s * 9.01, 0);
      at(q, ang + (s * Math.PI) / 2, 0);
      for (const t of [-1, 1]) {
        post(t * 1.8, 1.6, -0.79, 0.11, 3.2, 0.11, wood);
        post(t * 1.8, 1.3, 0.79, 0.11, 2.6, 0.11, wood);
        box(t * 1.8, 2.92, 0, 0.1, 0.1, 1.87, wood, 0, 0, 0.35);
        draw("lamp", t * 1.8, 2.33, 0.82, 0.34, 0.55, 0.34, 0xff450c);
      }
      b.cloth(
        0,
        3.05,
        -0.79,
        3.62,
        1.76,
        r() > 0.48 ? 0xb91f0c : 0xedaa4a,
        true,
      );
      box(0, 0.5, 0, 3.66, 1, 1.34, wood);
      box(0, 1, 0, 3.86, 0.14, 1.48, 0xbb804b);
      for (let k = 0; k < 8; k++)
        draw(
          "ball",
          k * 0.42 - 1.55,
          1.26,
          0,
          0.43,
          0.47,
          0.43,
          k % 2 ? gold : red,
        );
    }
  for (const t of [...town.trees, ...bankTrees]) {
    at(t);
    const h = 4 + r() * 6,
      color = [0xc34613, 0xf39c18, 0xad2411, 0x606628, 0x466033, 0xe9720d][
        Math.floor(r() * 6)
      ];
    post(0, h * 0.37, 0, 0.33, h * 0.75, 0.35, wood);
    for (let i = 0; i < 10; i++) {
      const a = r() * 6.28,
        u = r() * h * 0.29,
        x = Math.sin(a) * u,
        z = Math.cos(a) * u,
        y = h * (0.86 + r() * 0.21) - u * 0.66,
        q = h * (0.23 + r() * 0.25);
      draw("leaf", x, y, z, q * 1.28, q, 1, color, r(), a, r() * 2);
      draw("leaf", x, y, z, q, q, 1, color, r(), a + 1.58, r());
      detail(91);
      for (let j = 0; j < 5; j++)
        draw(
          "leaf",
          x + q * (r() - 0.5),
          y + q * (r() - 0.5) * 0.67,
          z + q * (r() - 0.5),
          q * 0.78,
          q * 0.71,
          1,
          color,
          r(),
          r() * 6,
          r() * 2,
        );
      detail(0);
    }
  }
  // A low walled perimeter, then forested foothills beyond the settlement.
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 2; j++)
      for (let i = -8; i <= 8; i++) {
        const q = j
          ? { x: sign * 168, z: i * 20 - 15 }
          : { x: i * 20, z: sign * 170 - 15 };
        at(q, j ? Math.PI / 2 : 0, 0);
        if (j || i !== 0) {
          box(0, 1.76, 0, 20, 6.25, 2, 0x837164);
          box(0, 5, 0, 20, 0.48, 2.4, 0x51443c);
          for (let k = -9; k < 10; k += 2)
            box(k, 5.61, 0, 1.1, 0.94, 2, 0x9c8974);
        }
        if (i % 4 === 0 && i) {
          box(0, 6.7, 0, 7, 4, 6, wood);
          draw("roof", 0, 8.7, 0, 10, 2.2, 9, 0x394349);
        }
      }
  }
  return water.material.uniforms.time;
}
