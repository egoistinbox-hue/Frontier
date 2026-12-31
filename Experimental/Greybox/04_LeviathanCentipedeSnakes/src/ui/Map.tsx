import { useEffect, useRef, type RefObject } from "react";
import type { Engine } from "../engine/engine";
import { BURROW, K } from "../engine/leviathan/spine";

/** Live circuit map. Leviathans are drawn as their real body curve, so blocks and coils are readable. */
export function CircuitMap({ engine, size = 208 }: { engine: RefObject<Engine | null>; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      x = c.getContext("2d")!,
      d = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = size * d;
    let raf = 0,
      last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 66) return;
      last = now;
      const sim = engine.current?.sim;
      if (!sim) return;
      const S = (size * d) / 1130,
        o = (size * d) / 2,
        X = (v: number) => o - v * S,
        Y = (v: number) => o - v * S;
      x.clearRect(0, 0, c.width, c.height);
      x.lineJoin = x.lineCap = "round";
      for (const r of [...sim.world.routes].reverse()) {
        x.beginPath();
        for (let i = 0; i < r.n; i += 3) x.lineTo(X(r.x[i]), Y(r.z[i]));
        if (r.closed) x.closePath();
        x.strokeStyle = r.hazard ? "rgba(241,242,239,.34)" : "rgba(241,242,239,.62)";
        x.lineWidth = (r.hazard ? 1.4 : 3) * d;
        x.stroke();
      }
      const g = sim.world.at(sim.world.main, 0, 0);
      x.fillStyle = "#f1f2ef";
      x.fillRect(X(g.x) - 1.5 * d, Y(g.z) - 6 * d, 3 * d, 12 * d);
      for (const l of sim.levis) {
        const s = l.spine,
          asleep = l.mind.state === "dormant";
        x.beginPath();
        for (let k = 0; k < K; k += 3) x.lineTo(X(s.nx[k]), Y(s.nz[k]));
        x.strokeStyle = l.sp.chart;
        x.globalAlpha = asleep ? 0.35 : l.medium === BURROW ? 0.6 : 1;
        x.lineWidth = (asleep ? 1.6 : 2.6) * d;
        x.setLineDash(l.medium === BURROW ? [2.5 * d, 3 * d] : []);
        x.stroke();
        x.setLineDash([]);
        x.beginPath();
        x.arc(X(s.nx[0]), Y(s.nz[0]), (asleep ? 1.8 : 3.2) * d, 0, 7);
        x.fillStyle = l.sp.chart;
        x.fill();
        x.globalAlpha = 1;
      }
      for (const r of sim.racers) {
        if (!r.alive) continue;
        x.beginPath();
        x.arc(X(r.x), Y(r.z), 1.9 * d, 0, 7);
        x.fillStyle = r.threat > 0.45 ? "#f5c73a" : "#f1f2ef";
        x.fill();
      }
      const cam = engine.current!.camera,
        m = cam.matrixWorld.elements;
      const a = Math.atan2(m[8], m[10]);
      x.save();
      x.translate(X(cam.position.x), Y(cam.position.z));
      x.rotate(-a);
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(-6 * d, 13 * d);
      x.lineTo(6 * d, 13 * d);
      x.closePath();
      x.fillStyle = "rgba(241,242,239,.3)";
      x.fill();
      x.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine, size]);
  return <canvas ref={ref} role="img" aria-label="Circuit map with racer and Leviathan positions" style={{ width: size, height: size }} />;
}
