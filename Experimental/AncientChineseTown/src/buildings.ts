import type { Builder } from "./builder";
export const wood = 0x522719,
  gold = 0xe8a04a,
  red = 0xa32916,
  stone = 0x887e70;
export function buildings(b: Builder) {
  const { r, at, box, post, ball, draw, detail, cloth, town } = b;
  const pick = (a: number[]) => a[Math.floor(r() * a.length)];
  function pot(x: number, y: number, z: number, h: number, c: number) {
    ball(x, y + h * 0.43, z, h * 0.82, h * 0.85, h * 0.82, c);
    post(x, y + h * 0.87, z, h * 0.42, h * 0.24, h * 0.42, c);
    post(x, y + h, z, h * 0.32, 0.018, h * 0.32, 0x24170f);
  }
  function lantern(x: number, y: number, z: number) {
    post(x, y + 0.34, z, 0.04, 0.65, 0.04, wood);
    draw("lamp", x, y, z, 0.46, 0.62, 0.46, 0xff4814);
    detail(65);
    for (const s of [-1, 1]) post(x, y + 0.29 * s, z, 0.25, 0.09, 0.25, gold);
    post(x, y - 0.48, z, 0.055, 0.33, 0.055, red);
    detail(0);
  }
  for (const l of town.courtyards) {
    at(l, l.a);
    const h = l.w / 2 - 0.4;
    box(0, -0.18, 0, l.w, 0.46, l.d, 0x9b8d72);
    for (const s of [-1, 1]) {
      box(s * (h - 1.27), 1.33, 0, 2.54, 2.66, l.d - 0.52, 0xb69469);
      draw(
        "roof",
        s * (h - 1.27),
        2.68,
        0,
        l.d + 0.6,
        1.65,
        4.17,
        0x39444b,
        0,
        1.57,
      );
      for (let i = -h; i < h; i += 2.33) {
        post(s * (h - 2.79), 1.41, i, 0.22, 2.82, 0.22, wood);
        box(s * (h - 2.59), 1.52, i + 0.6, 0.14, 1.4, 0.95, wood);
      }
      box(s * (h / 2 + 0.65), 1, h, h - 1.33, 2, 0.25, 0xd0b48d);
      box(s * (h / 2 + 0.65), 2.02, h, h - 1.33, 0.18, 0.47, wood);
      post(s * 1.38, 1.33, h, 0.29, 2.66, 0.29, red);
      lantern(s * 1.81, 1.89, h + 0.46);
    }
    box(0, 1.57, -h + 1.5, l.w - 5, 3.14, 3, 0xbd9e73);
    draw("roof", 0, 3.17, -h + 1.5, l.w - 2.4, 2, 4.7, 0x35414a);
    box(0, 1.33, -h + 3, 2.22, 2.63, 0.19, wood);
    draw("roof", 0, 2.63, h, 4.7, 0.99, 2.14, 0x37444a);
    post(0, 0.31, 0.57, 1.95, 0.62, 1.95, stone);
    post(0, 0.63, 0.57, 1.66, 0.06, 1.66, 0x264a46);
    for (const s of [-1, 1]) post(s, 1.33, 0.57, 0.11, 2.62, 0.11, wood);
    draw("roof", 0, 2.52, 0.57, 3, 0.66, 2.3, 0x454342);
  }
  for (const l of town.lots) {
    at(l, l.a);
    const { kind: k, w, d, levels } = l,
      pag = k === "pagoda",
      fine = pag || k === "hall" || k === "shrine",
      home = ["house", "estate", "garden"].includes(k),
      beam = fine ? red : pick([wood, 0x702c1a, 0x49231e, 0x803c22]),
      wall = pick([0xd7b780, 0xbda174, 0xe4cfaa, 0xb5885f, 0x9f6741]),
      tile = fine
        ? 0x31454b
        : pick([0x39434b, 0x46535a, 0x414148, 0x524a43, 0x354447]),
      H = fine ? 3.85 : 3 + r() * 0.5;
    box(0, -0.19, 0, w + 0.5, 1, d + 0.55, stone);
    for (let i = 0; i < 3; i++)
      box(
        0,
        0.25 - i * 0.12,
        d / 2 + 0.42 + i * 0.27,
        w * 0.46,
        0.18,
        0.38,
        stone,
      );
    const balcony = pag || r() < 0.68;
    for (let j = 0; j < levels; j++) {
      const W = pag ? w * (0.84 - j * 0.083) : w,
        D = pag ? W : d,
        f = D / 2,
        y = 0.38 + j * H,
        top = y + H,
        over = pag ? 2.2 : 1 + r() * 0.6;
      box(0, y, 0, W + 0.2, 0.22, D + 0.2, wood);
      box(0, top - 0.15, 0, W + 0.52, 0.27, D + 0.56, beam);
      box(0, y + H / 2, -f, W, H, 0.16, wall);
      for (const s of [-1, 1]) {
        box(s * (W / 2 - 0.08), y + H * 0.5, 0, 0.16, H, D, wall);
        for (const t of [-1, 0, 1])
          box((s * W) / 2, y + H / 2, t * f, 0.25, H, 0.25, beam);
        box((s * W) / 2, y + 0.42, 0, 0.22, 0.6, D, beam);
        box((s * W) / 2, y + H - 0.64, 0, 0.25, 0.14, D, beam);
        if (!pag || !j)
          box(s * W * 0.345, y + 0.5, f, W * 0.31, 0.96, 0.13, beam);
        detail(pag ? 155 : 87);
        for (const t of [-1, 1]) {
          const xx = s * (W / 2 + 0.04),
            zz = t * f * 0.5;
          box(xx, y + H * 0.515, zz, 0.12, H * 0.49, f * 0.65, beam);
          for (let a = -2; a <= 2; a++) {
            box(
              xx + s * 0.07,
              y + H * 0.53,
              zz + a * f * 0.12,
              0.05,
              H * 0.36,
              f * 0.092,
              pag ? 0xf5a040 : 0xb78355,
            );
          }
          for (const v of [-1, 1])
            box(
              xx + s * 0.12,
              y + H * 0.53 + v * 0.21,
              zz,
              0.08,
              0.068,
              f * 0.63,
              beam,
            );
          if (fine) {
            draw(
              "lamp",
              xx + s * 0.75,
              top - 1,
              zz,
              0.45,
              0.68,
              0.45,
              0xff3813,
            );
            box(xx + s * 0.73, top - 0.42, zz, 0.055, 0.84, 0.055, wood);
          }
        }
        detail(0);
        if (pag) {
          box(s * (W / 2 + 0.1), top - 0.37, 0, 0.26, 0.095, D + 0.5, gold);
          box(s * (W / 2 + 0.06), y + 0.58, 0, 0.24, 0.089, D + 0.2, gold);
        }
        for (const m of [1, 0.37]) {
          const x = s * (W / 2 - 0.08) * m;
          post(x, y + H / 2, f + 0.12, 0.24, H, 0.24, beam);
          detail(78);
          post(x, y + 0.18, f + 0.12, 0.36, 0.36, 0.36, stone);
          for (let n = 0; n < 3; n++)
            box(
              x,
              top - 0.65 + n * 0.16,
              f + 0.18,
              0.45 + n * 0.29,
              0.13,
              0.53 + n * 0.32,
              n === 1 && fine ? gold : beam,
            );
          detail(0);
        }
        detail(57);
        for (let i = 0; i <= 9; i++)
          box(
            s * W * (0.19 + 0.033 * i),
            y + H * 0.53,
            f + 0.085,
            0.047,
            H * 0.52,
            0.07,
            wood,
          );
        for (let i = 0; i < 4; i++)
          box(
            s * W * 0.345,
            y + H * 0.34 + i * 0.42,
            f + 0.09,
            W * 0.32,
            0.064,
            0.08,
            wood,
          );
        detail(0);
        if (fine || j === 0 || r() < 0.5)
          lantern(s * (W / 2 - 0.44), top - 1, f + 0.68);
      }
      box(0, top - 0.49, f + 0.1, W + 0.55, 0.24, 0.32, beam);
      if (j && balcony) {
        for (let face = 0; face < (pag ? 4 : 1); face++) {
          const yaw = (face * Math.PI) / 2,
            si = Math.sin(yaw),
            co = Math.cos(yaw),
            z = f + 0.96;
          box(si * z, y, co * z, W + 2.7, 0.24, 1.95, beam, 0, yaw);
          box(
            si * (z + 0.72),
            y + 0.95,
            co * (z + 0.72),
            W + 2.7,
            0.12,
            0.14,
            beam,
            0,
            yaw,
          );
          detail(90);
          for (let i = -W / 2 - 1; i <= W / 2 + 1; i += 0.48)
            box(
              si * (z + 0.72) + co * i,
              y + 0.52,
              co * (z + 0.72) - si * i,
              0.085,
              0.95,
              0.09,
              beam,
              0,
              yaw,
            );
          detail(0);
        }
      }
      if (j === levels - 1 || pag || balcony) {
        const peak = pag || k === "shrine",
          hh =
            j === levels - 1 ? (fine ? 2.85 : 1.55 + r()) : pag ? 1.57 : 0.85;
        draw(
          peak ? "spire" : "roof",
          0,
          top,
          0,
          W + over * 2,
          hh,
          D + over * 2,
          tile,
        );
        box(0, top + 0.01, 0, W + 0.9, 0.16, D + 0.9, wood);
        const ridge = peak ? 0.36 : (W + over * 2) * 0.55;
        box(0, top + hh + 0.06, 0, ridge, 0.21, 0.28, tile);
        for (const s of [-1, 1]) {
          box(
            s * ridge * 0.5,
            top + hh + 0.19,
            0,
            0.4,
            0.17,
            0.27,
            tile,
            s * 0.68,
          );
          for (const t of [-1, 1]) {
            const x = s * (W / 2 + over),
              z = t * (f + over);
            box(x, top + hh * 0.49, z, 0.16, 0.48, 0.16, tile, -s * 0.55);
            if (fine)
              ball(x, top + hh * 0.49 + 0.23, z, 0.18, 0.21, 0.18, gold);
          }
        }
        if (pag && j === levels - 1) {
          post(0, top + hh + 1.6, 0, 0.16, 3.8, 0.16, gold);
          for (let i = 0; i < 6; i++)
            ball(
              0,
              top + hh + 0.36 + i * 0.43,
              0,
              1.14 - i * 0.15,
              0.5,
              1.14 - i * 0.15,
              gold,
            );
        }
      }
      // Furnish the volume between front lattice and rear wall.
      detail(44);
      box(0, y + 0.12, 0, W - 0.4, 0.04, D - 0.4, 0xa05b32);
      box(-W * 0.17, y + 1.39, -f * 0.64, 0.12, 2.66, D * 0.34, beam);
      for (const s of [-1, 1]) {
        box(W * (0.16 + s * 0.27), y + 1.34, -f + 0.48, 0.12, 2.53, 0.74, wood);
        box(
          W * (0.16 + s * 0.27),
          y + 1.34,
          -f + 0.91,
          0.094,
          2.53,
          0.12,
          0x9a552c,
        );
        box(
          -W * 0.17,
          y + 1.43,
          -f * 0.64 + s * D * 0.17,
          0.17,
          2.8,
          0.1,
          0xbb8140,
        );
        box(
          -W * 0.17,
          y + 1.43 + s * 0.86,
          -f * 0.64,
          0.16,
          0.1,
          D * 0.33,
          gold,
        );
        post(s * W * 0.31, y + H * 0.5, -f * 0.59, 0.19, H, 0.19, beam);
        box(0, top - 0.32, s * f * 0.59, W, 0.23, 0.26, beam);
        box(s * W * 0.31, top - 0.26, 0, 0.25, 0.16, D, beam);
      }
      box(W * 0.16, y + 2.63, -f + 0.48, W * 0.58, 0.15, 0.87, wood);
      for (let i = 0; i < 8; i++)
        box(
          -W * 0.17,
          y + 1.42,
          -f * 0.945 + i * D * 0.043,
          0.15,
          1.64,
          0.046,
          0xc68b47,
        );
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256;
        post(
          0.49 * Math.cos(a),
          y + 1.05,
          0.2 + 0.49 * Math.sin(a),
          0.152,
          0.138,
          0.152,
          0xe7d7af,
        );
        post(
          0.49 * Math.cos(a),
          y + 1.124,
          0.2 + 0.49 * Math.sin(a),
          0.128,
          0.017,
          0.128,
          0x632d14,
        );
      }
      for (let i = 0; i < 4; i++) {
        box(
          W * 0.16,
          y + 0.42 + i * 0.56,
          -f + 0.5,
          W * 0.54,
          0.09,
          0.65,
          wood,
        );
        for (let m = 0; m < 5; m++) {
          const x = W * (m * 0.09 - 0.04);
          if (["library", "medicine", "silk", "weaver"].includes(k))
            box(
              x,
              y + 0.67 + i * 0.56,
              -f + 0.52,
              W * 0.081,
              0.4,
              0.42,
              pick([0xc68d39, red, wood, 0x416f67]),
            );
          else
            pot(
              x,
              y + 0.47 + i * 0.56,
              -f + 0.51,
              0.31 + r() * 0.19,
              pick([0x658483, 0xd0baa0, 0x985135]),
            );
        }
      }
      if (home || (j > 0 && !fine)) {
        box(-W * 0.33, y + 0.4, -0.45, 1.6, 0.51, 2.5, beam);
        box(-W * 0.33, y + 0.71, -0.45, 1.52, 0.15, 2.4, 0xb66743);
        box(-W * 0.33, y + 0.85, -1.32, 1.23, 0.17, 0.51, 0xebce93);
      } else {
        box(-W * 0.3, y + 0.6, f - 0.42, W * 0.33, 1, 0.78, wood);
        box(-W * 0.3, y + 1.13, f - 0.42, W * 0.35, 0.1, 0.87, 0xb07440);
        for (let i = 0; i < 6; i++)
          pot(
            -W * 0.44 + i * W * 0.053,
            y + 1.2,
            f - 0.46,
            0.23 + r() * 0.27,
            pick([0x985a37, 0xe9cca1, 0x688078]),
          );
      }
      post(0, y + 0.5, 0.2, 0.2, 0.78, 0.2, wood);
      post(0, y + 0.93, 0.2, 1.4, 0.1, 1.4, 0xa46439);
      pot(0, y + 0.99, 0.2, 0.32, 0xb5a67f);
      for (const s of [-1, 1]) {
        box(s, y + 0.36, 0.2, 0.44, 0.46, 0.46, beam);
        box(s, y + 0.63, 0.2, 0.56, 0.08, 0.56, wood);
      }
      if (j < levels - 1)
        for (let i = 0; i < 13; i++)
          box(
            W * 0.4,
            y + 0.22 + (i * H) / 13,
            1.5 - i * 0.26,
            1.05,
            0.24,
            0.3,
            wood,
          );
      if (k === "forge") {
        post(-W * 0.34, y + 0.58, 0, 1.68, 1, 1.68, stone);
        draw("lamp", -W * 0.34, y + 1.11, 0, 1.28, 0.19, 1.28, 0xff6413);
      }
      if (k === "wood")
        for (let i = 0; i < 6; i++)
          post(-W * 0.37 + i * 0.24, y + 1.1, 0, 0.2, 2, 0.2, 0xca9452);
      for (const s of [-1, 1])
        post(0, top - 0.9 + s * 0.29, -1, 0.32, 0.084, 0.32, wood);
      draw("lamp", 0, top - 0.9, -1, 0.47, 0.67, 0.47, 0xffac48);
      post(0, top - 0.46, -1, 0.05, 0.78, 0.05, wood);
      detail(0);
    }
    if (!home && !pag) {
      const c = pick([0xb82715, 0xd85021, 0xe2ab5c, 0x317773, 0x9c2416]),
        z = d / 2 + 0.29;
      box(0, H - 0.24, z, w * 0.32, 0.71, 0.16, 0x302019);
      for (const s of [-1, 1])
        box(0, H - 0.24 + s * 0.3, z + 0.1, w * 0.3, 0.03, 0.03, gold);
      if (!fine && r() < 0.8) {
        const x = -w * 0.29;
        cloth(x, 2.68, z + 0.1, w * 0.41, 1.68, c, true);
        for (const s of [-1, 1])
          post(x + s * w * 0.205, 1.21, z + 1.6, 0.079, 2.42, 0.079, wood);
        box(x, 2.38, z + 1.6, w * 0.43, 0.09, 0.09, wood);
        detail(52);
        box(x, 0.86, z + 0.92, w * 0.38, 0.13, 0.97, 0xa2633b);
        for (const s of [-1, 1])
          box(x + s * w * 0.16, 0.42, z + 0.92, 0.14, 0.84, 0.77, wood);
        for (let i = 0; i < 9; i++) {
          const px = x + w * (i * 0.038 - 0.154);
          if (k === "pottery" || k === "kiln")
            pot(px, 0.94, z + 0.91, 0.34 + r() * 0.3, 0x925537);
          else
            for (let t = 0; t < 3; t++)
              ball(
                px,
                1,
                z + 0.66 + 0.26 * t,
                0.27,
                0.26,
                0.27,
                pick([0xd44b16, 0xe5a725, 0x849939]),
              );
        }
        detail(0);
      }
      box(w * 0.31, H - 0.26, z + 0.41, 0.09, 0.09, 0.88, wood);
      box(w * 0.31, H - 0.26, z + 0.84, 1.02, 0.075, 0.075, wood);
      cloth(w * 0.31, H - 0.29, z + 0.84, 0.92, 1.68, c);
    } else {
      detail(55);
      for (const s of [-1, 1])
        pot(s * w * 0.35, 0.02, d / 2 + 0.79, 0.86, 0x794328);
      detail(0);
    }
  }
}
