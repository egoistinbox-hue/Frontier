import { useEffect, useRef } from "react";
import type { Engine, Hud } from "@/game/engine";
import { GRID, HALF } from "@/game/world/data";
import type { Level } from "@/game/world/level";
import { hex } from "./parts";

const cache = new WeakMap<Level, HTMLCanvasElement>();
function plate(L: Level) {
  let c = cache.get(L);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = GRID;
  const g = c.getContext("2d")!,
    im = g.createImageData(GRID, GRID);
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const k = j * GRID + i;
      const s = 1 + Math.max(-0.4, Math.min(0.4, (L.h0[k] - L.h0[j * GRID + Math.max(0, i - 2)]) * 0.22));
      const wet = L.water > L.h0[k];
      const w = L.biome.water[L.water - L.h0[k] > 2 ? 1 : 0];
      const c3 = wet ? [(w >> 16) & 255, (w >> 8) & 255, w & 255] : [L.tint[k * 4], L.tint[k * 4 + 1], L.tint[k * 4 + 2]];
      for (let q = 0; q < 3; q++) im.data[k * 4 + q] = c3[q] * s * 0.72;
      im.data[k * 4 + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  g.fillStyle = "#0008";
  for (const p of L.pillars) {
    g.beginPath();
    g.arc((p.x + HALF) / 2, (p.z + HALF) / 2, p.r / 2, 0, 7);
    g.fill();
  }
  cache.set(L, c);
  return c;
}

/** Everything on the level at a glance; click to send the free camera there. */
export function MiniMap({ engine, hud }: { engine: Engine; hud: Hud }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current,
      sim = engine.sim;
    if (!c || !sim) return;
    const L = sim.levels[hud.view],
      S = c.width,
      g = c.getContext("2d")!,
      k = S / (HALF * 2);
    const X = (v: number) => (v + HALF) * k;
    g.imageSmoothingEnabled = true;
    g.drawImage(plate(L), 0, 0, S, S);
    g.fillStyle = "#c9c2b0";
    for (const b of L.buildings) if (!b.collapsed) g.fillRect(X(b.x - (b.nx * b.cw) / 2), X(b.z - (b.nz * b.cw) / 2), b.nx * b.cw * k, b.nz * b.cw * k);
    g.fillStyle = "#ffe9a8";
    for (const i of L.items) if (!i.taken) g.fillRect(X(i.x) - 1.5, X(i.z) - 1.5, 3, 3);
    for (const p of L.portals) {
      g.strokeStyle = hex(p.color);
      g.lineWidth = 4;
      g.beginPath();
      g.arc(X(p.x), X(p.z), 7, 0, 7);
      g.stroke();
    }
    for (const l of sim.leviathans(hud.view)) {
      const o = [0, 0, 0, 0, 0, 0];
      g.strokeStyle = l.under ? "#ff5a3c88" : "#ff5a3c";
      g.lineWidth = l.under ? 2.5 : 4.5;
      g.lineCap = "round";
      g.beginPath();
      for (let s = 0; s < l.length; s += 5) {
        l.trail.at(s, o);
        if (s === 0) g.moveTo(X(o[0]), X(o[2]));
        else g.lineTo(X(o[0]), X(o[2]));
      }
      g.stroke();
      g.fillStyle = "#ffd9c8";
      g.beginPath();
      g.arc(X(l.x), X(l.z), 3.4, 0, 7);
      g.fill();
    }
    for (const v of sim.vehicles(hud.view)) {
      if (!v.alive || v.finished >= 0) continue;
      g.fillStyle = hex(v.color);
      g.strokeStyle = "#111";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(X(v.x), X(v.z), 4.4, 0, 7);
      g.fill();
      g.stroke();
    }
    const cam = engine.rig.cam,
      e = cam.matrixWorld.elements,
      a = Math.atan2(-e[8], -e[10]);
    g.fillStyle = "#ffffff38";
    g.beginPath();
    g.moveTo(X(cam.position.x), X(cam.position.z));
    for (const d of [-0.5, 0.5]) g.lineTo(X(cam.position.x + Math.sin(a + d) * 70), X(cam.position.z + Math.cos(a + d) * 70));
    g.fill();
  });
  return (
    <canvas
      ref={ref}
      width={384}
      height={384}
      aria-label="Level map. Click to fly there."
      className="block aspect-square w-full cursor-crosshair rounded-md"
      onClick={(ev) => {
        const b = ev.currentTarget.getBoundingClientRect(),
          L = engine.sim!.levels[hud.view];
        const x = ((ev.clientX - b.left) / b.width - 0.5) * HALF * 2,
          z = ((ev.clientY - b.top) / b.height - 0.5) * HALF * 2;
        engine.rig.cam.position.set(x, L.coverAt(x, z + 26) + 22, z + 30);
        engine.rig.cam.lookAt(x, L.coverAt(x, z), z);
        engine.rig.release();
        engine.rig.set("fly");
      }}
    />
  );
}
