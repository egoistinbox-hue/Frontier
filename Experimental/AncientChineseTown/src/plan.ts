export function rng(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export type P = { x: number; z: number };
export type Node = P & { i: number; edges: Edge[] };
export type Edge = {
  a: Node;
  b: Node;
  w: number;
  bridge: boolean;
  len: number;
  angle: number;
};
export type Lot = P & {
  a: number;
  w: number;
  d: number;
  kind: string;
  levels: number;
};
export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
export const mix = (a: P, b: P, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  z: a.z + (b.z - a.z) * t,
});
export function offset(p: P, a: number, x: number, z: number) {
  return {
    x: p.x + x * Math.cos(a) + z * Math.sin(a),
    z: p.z + z * Math.cos(a) - x * Math.sin(a),
  };
}
export function connected(nodes: Node[], skip?: Edge) {
  const seen = new Set([nodes[0]]);
  for (const n of seen)
    for (const e of n.edges) if (e !== skip) seen.add(e.a === n ? e.b : e.a);
  return seen.size === nodes.length;
}
export function plan(seed: number) {
  const r = rng(seed),
    nodes: Node[] = [],
    edges: Edge[] = [],
    lots: Lot[] = [],
    phase = r() * 6,
    freq = 0.026 + r() * 0.015;
  const height = (p: P) =>
    Math.max(0, Math.abs(p.x) - 25) *
    (0.022 + 0.018 * Math.sin(p.z * 0.033 + phase));
  const rows = Array.from({ length: 10 }, (_, i) => {
    const z = (i - 5) * 34 + (r() - 0.5) * 9;
    return { z, x: 8 * Math.sin(z * freq + phase) + 4 * Math.sin(z * 0.062) };
  });
  const grid = rows.map(({ x, z }) =>
    Array.from({ length: 10 }, (_, j) => {
      const k = j < 5 ? 4 - j : j - 5,
        s = j < 5 ? -1 : 1;
      const n: Node = {
        x: x + s * (12 + k * 34 + (k ? (r() - 0.5) * 17 : 0)),
        z: z + (k ? (r() - 0.5) * 21 : 0),
        i: nodes.length,
        edges: [],
      };
      nodes.push(n);
      return n;
    }),
  );
  function link(a: Node, b: Node, bridge = false) {
    const e = {
      a,
      b,
      bridge,
      w: bridge ? 5.6 : 4 + r() * 3,
      len: dist(a, b),
      angle: Math.atan2(a.z - b.z, b.x - a.x),
    };
    a.edges.push(e);
    b.edges.push(e);
    edges.push(e);
  }
  grid.forEach((row, i) =>
    row.forEach((n, j) => {
      if (i) link(grid[i - 1][j], n);
      if (j && j !== 5) link(row[j - 1], n);
      if (j === 5 && ([1, 4, 7, 9].includes(i) || (i === 2 && r() < 0.5)))
        link(row[4], n, true);
    }),
  );
  for (let k = 0; k < 65; k++) {
    const e = edges[Math.floor(r() * edges.length)];
    if (
      e.bridge ||
      e.a.edges.length <= 2 ||
      e.b.edges.length <= 2 ||
      ([4, 5].includes(e.a.i % 10) && e.b.i - e.a.i === 10)
    )
      continue;
    for (const n of [e.a, e.b]) n.edges.splice(n.edges.indexOf(e), 1);
    if (edges.every((f) => connected(nodes, f)))
      edges.splice(edges.indexOf(e), 1);
    else for (const n of [e.a, e.b]) n.edges.push(e);
  }
  const districts = [
    grid[7][4],
    grid[5][5],
    grid[2][2 + Math.floor(r() * 2)],
    grid[3 + Math.floor(r() * 3)][8],
    grid[7][2],
  ];
  const near = (p: P) =>
    districts.reduce(
      (v, n, i) => (dist(p, n) < dist(p, districts[v]) ? i : v),
      0,
    );
  const rectangles: Lot[] = edges.map((e) => ({
    ...mix(e.a, e.b, 0.5),
    a: e.angle,
    w: e.len + e.w,
    d: e.w + 0.7,
    kind: "road",
    levels: 0,
  }));
  function fits(l: Lot) {
    return !rectangles.some((b) => {
      if (dist(l, b) > (l.w + l.d + b.w + b.d) * 0.51) return false;
      return ![l.a, b.a, l.a + Math.PI / 2, b.a + Math.PI / 2].some((a) => {
        const size = (o: Lot) =>
          Math.abs(Math.cos(a - o.a)) * o.w + Math.abs(Math.sin(a - o.a)) * o.d;
        return (
          Math.abs((b.x - l.x) * Math.cos(a) - (b.z - l.z) * Math.sin(a)) * 2 >
          size(l) + size(b) + 0.65
        );
      });
    });
  }
  const add = (l: Lot) => {
    rectangles.push(l);
    lots.push(l);
  };
  for (let i = 0; i < 9; i++) {
    const a = rows[i],
      b = rows[i + 1];
    rectangles.push({
      ...mix(a, b, 0.5),
      w: 16,
      d: dist(a, b) + 1,
      a: Math.atan2(b.x - a.x, b.z - a.z),
      kind: "river",
      levels: 0,
    });
  }
  for (const [i, j] of [
    [5, 5],
    [1, 3],
    [3, 7],
    [7, 1],
    [1, 8],
  ]) {
    const p = mix(grid[i][j], grid[i + 1][j], 0.48);
    const b = mix(grid[i][j + 1], grid[i + 1][j + 1], 0.48);
    for (const w of [13, 11, 9]) {
      const l = {
        ...mix(p, b, 0.43),
        w,
        d: w,
        a: -1.57 + (r() - 0.5) * 0.35,
        levels: i === 5 ? 6 : 3 + Math.floor(r() * 3),
        kind: "pagoda",
      };
      if (fits(l)) {
        add(l);
        break;
      }
    }
  }
  const kinds = [
    ["tea", "silk", "pottery", "inn", "food"],
    ["hall", "tea", "shrine", "library"],
    ["house", "house", "estate", "garden"],
    ["forge", "kiln", "weaver", "wood"],
    ["house", "inn", "medicine", "tea"],
  ];
  for (const e of [...edges].sort(
    (a, b) => Math.abs(a.a.x) - Math.abs(b.a.x),
  )) {
    if (e.bridge) continue;
    for (const s of [-1, 1]) {
      const a = e.angle + (s === 1 ? Math.PI : 0);
      let t = 3 + r() * 2;
      while (t < e.len - 5) {
        const w = 6 + r() * 6,
          d = 5 + r() * 4;
        const p = offset(
          e.a,
          e.angle,
          t + w / 2,
          s * (e.w / 2 + d / 2 + 1.1 + r() * 1.8),
        );
        const k = kinds[near(p)],
          kind = k[Math.floor(r() * k.length)];
        const l = {
          ...p,
          a,
          w,
          d,
          kind,
          levels:
            kind === "hall"
              ? 2
              : 1 + Number(r() < 0.55) + Number(kind === "inn"),
        };
        if (fits(l)) {
          add(l);
          t += w + 1.3;
        } else t += 2.2;
      }
    }
  }
  const courtyards: Lot[] = [];
  const land = rng(seed + 882);
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 9; j++) {
      if (j === 4) continue;
      const a = mix(grid[i][j], grid[i][j + 1], 0.5),
        b = mix(grid[i + 1][j], grid[i + 1][j + 1], 0.5);
      for (const w of [17, 14, 11]) {
        const p = mix(a, b, 0.5);
        const l = {
          ...p,
          w,
          d: w,
          kind: "estate",
          levels: 1,
          a: Math.atan2(b.x - a.x, b.z - a.z) + (land() - 0.5) * 0.35,
        };
        if (!fits(l)) continue;
        rectangles.push(l);
        courtyards.push(l);
        break;
      }
    }
  const trees: Lot[] = [];
  for (let i = 0; i < 1800; i++) {
    const l = {
      x: r() * 298 - 149,
      z: r() * 302 - 169,
      w: 2,
      d: 2,
      a: 0,
      kind: "tree",
      levels: 0,
    };
    if (fits(l)) {
      trees.push(l);
      rectangles.push(l);
    }
  }
  return {
    seed,
    nodes,
    edges,
    lots,
    courtyards,
    trees,
    rows,
    districts,
    height,
    near,
  };
}
export type Town = ReturnType<typeof plan>;
export const names = [
  "Lantern Market",
  "Temple Quarter",
  "Jade Gardens",
  "Artisan Ward",
  "West Gate",
];
