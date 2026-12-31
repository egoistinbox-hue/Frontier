// Run with npx tsx tests/verify.ts
import { strict as assert } from "node:assert";
import * as T from "three";
import { plan, connected } from "../src/plan";
import { nextRoad } from "../src/world";
import { deck } from "../src/terrain";
import { fabrics } from "../src/cloth";
const signatures = new Set<string>();
for (const seed of [8421, 1, 222, 47378, 9981]) {
  const t = plan(seed),
    copy = plan(seed);
  const signature = JSON.stringify([
    t.rows,
    t.lots,
    t.courtyards,
    t.edges.map((e) => [e.a.i, e.b.i]),
  ]);
  assert(!signatures.has(signature));
  signatures.add(signature);
  assert.deepEqual(copy.lots, t.lots);
  assert.deepEqual(copy.trees, t.trees);
  assert(t.edges.every((e) => connected(t.nodes, e)));
  let tested = 0;
  for (const n of t.nodes)
    for (const incoming of n.edges) {
      for (const closed of [
        t.edges.find((e) => !n.edges.includes(e))!,
        ...n.edges.filter((e) => e !== incoming),
      ]) {
        const choices = new Set(
          [-1, 0, 1].map((s) => nextRoad(n, incoming, closed, s).f),
        );
        for (const out of n.edges)
          if (out !== closed && out !== incoming) assert(choices.has(out));
        assert(!choices.has(closed));
        tested++;
      }
    }
  for (const e of t.edges) {
    assert(e.w >= 4);
    for (let k = 0; k <= 50; k++) assert(Number.isFinite(deck(t, e, k / 50)));
    assert(Math.abs(deck(t, e, 0) - t.height(e.a) - 0.065) < 1e-6);
    assert(Math.abs(deck(t, e, 1) - t.height(e.b) - 0.065) < 1e-6);
  }
  console.log({
    seed,
    links: t.edges.length,
    lots: t.lots.length,
    courtyards: t.courtyards.length,
    approaches: tested,
  });
}
for (const cover of [true, false]) {
  const scene = new T.Scene(),
    solve = fabrics(scene, [
      { p: { x: 0, z: 0 }, y: 3, a: 0, w: 2, h: 1.6, cover, color: 0xffffff },
    ]);
  const mesh = scene.children[0] as T.Mesh;
  const v = mesh.geometry.attributes.position,
    initial = v.array.slice();
  for (let i = 0; i < 450; i++) solve(new T.Vector3(), i / 45, 1.5);
  assert(v.array.every(Number.isFinite));
  assert.deepEqual(v.array.slice(0, 27), initial.slice(0, 27));
  if (cover) assert.deepEqual(v.array.slice(-27), initial.slice(-27));
  assert.notDeepEqual(v.array.slice(27, 162), initial.slice(27, 162));
  console.log(cover ? "Awning" : "Banner", "anchors and movement passed");
}
