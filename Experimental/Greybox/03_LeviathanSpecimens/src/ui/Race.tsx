import type { Engine, Hud } from "@/game/engine";
import { BIOMES, GEAR, TYRES } from "@/game/world/data";
import { cn } from "@/utils/cn";
import { Bar, clock, hex } from "./parts";

/** Portal network: every node is a live level, the number under it is how many drivers are inside. */
export function Network({ engine, hud }: { engine: Engine; hud: Hud }) {
  const sim = engine.sim!;
  const { specs, stages } = sim.campaign;
  const W = 264,
    H = 112;
  const rows = Array.from({ length: stages }, (_, s) => specs.filter((q) => q.stage === s).length);
  const at = (id: number) => {
    const s = specs[id];
    return { x: 18 + (s.stage * (W - 60)) / (stages - 1), y: H / 2 - 4 + (s.slot - (rows[s.stage] - 1) / 2) * 37 };
  };
  const end = { x: W - 12, y: H / 2 - 4 };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="group" aria-label="Portal network">
      {specs.flatMap((s) =>
        s.exits.map((e, i) => {
          const a = at(s.id),
            b = e.to < 0 ? end : at(e.to);
          const bend = specs[e.to]?.stage === s.stage ? 14 : (i % 2 ? 1 : -1) * 6;
          return <path key={`${s.id}-${i}`} d={`M${a.x},${a.y} Q${(a.x + b.x) / 2 + (bend > 10 ? 16 : 0)},${(a.y + b.y) / 2 + bend} ${b.x},${b.y}`} fill="none" stroke="#fff" strokeOpacity={s.id === hud.view ? 0.62 : 0.2} strokeWidth={s.id === hud.view ? 1.6 : 1} />;
        }),
      )}
      <path d={`M${end.x - 4},${end.y - 8}h8v16h-8z`} fill="#efe8d8" />
      {specs.map((s) => {
        const p = at(s.id),
          n = sim.vehicles(s.id).length,
          pack = sim.leviathans(s.id);
        return (
          <g key={s.id} className="cursor-pointer" tabIndex={0} role="button" aria-label={`Watch ${s.name}`} onClick={() => engine.viewLevel(s.id)} onKeyDown={(e) => e.key === "Enter" && engine.viewLevel(s.id)}>
            <title>{`${s.name}, ${BIOMES[s.biome].label.toLowerCase()}. ${pack.length} × ${pack[0].sp.name}, ${n} driver${n === 1 ? "" : "s"}`}</title>
            <circle cx={p.x} cy={p.y} r={15} fill="transparent" />
            <circle cx={p.x} cy={p.y} r={s.id === hud.view ? 9 : 7} fill={hex(BIOMES[s.biome].portal)} stroke={s.id === hud.view ? "#fff" : "#1a1e21"} strokeWidth={2.4} />
            <text x={p.x} y={p.y + 21} textAnchor="middle" fontSize={12} fontWeight={700} fill={n ? "#efe8d8" : "#77766c"}>
              {n}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Everyone on the watched level, in starting order so the rows stay put. */
export function Drivers({ engine, hud }: { engine: Engine; hud: Hud }) {
  const sim = engine.sim!;
  const prey = new Map<number, number>();
  for (const l of sim.leviathans(hud.view)) if (l.lock) prey.set(l.lock.id, (prey.get(l.lock.id) ?? 0) + 1);
  const list = sim.runners.filter((r) => r.v.level === hud.view && r.v.finished < 0);
  const away = sim.runners.filter((r) => r.v.level >= 0 && r.v.finished < 0).length - list.length;
  return (
    <>
      <p className="mb-1 px-1 text-[15px] text-dim">
        <span className="text-bone">{list.length} here</span>, {away} on other levels
        {sim.waiting ? `, ${sim.waiting} yet to start` : ""}
        {sim.finishers ? `, ${sim.finishers} finished` : ""}
      </p>
      <ol className="flex flex-col">
        {list.map((r) => {
          const v = r.v,
            on = hud.sel?.type === "run" && hud.sel.id === v.id,
            n = prey.get(v.id) ?? 0;
          return (
            <li key={v.id}>
              <button type="button" onClick={() => engine.select(on ? null : { type: "run", id: v.id })} className={cn("flex w-full items-center gap-2 rounded-md px-1.5 py-[3px] text-left leading-tight", on ? "bg-white/14" : "hover:bg-white/8")}>
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: hex(v.color), opacity: v.alive ? 1 : 0.35 }} />
                <span className={cn("w-20 shrink-0 truncate font-bold", !v.alive && "text-dim")} style={n ? { color: "#ff8a70" } : undefined} title={n ? `Hunted by ${n}` : undefined}>
                  {v.name}
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] text-dim">{v.alive ? r.label : `Recovering, ${Math.ceil(v.respawn)}s`}</span>
                <Bar v={v.hp / 100} color={v.hp > 45 ? "#8fae7a" : "#ff5a3c"} className="w-9 shrink-0" />
              </button>
              {on && (
                <div className="mb-1 ml-5 flex flex-col gap-1 pr-2 pt-1 text-[14px] text-dim">
                  <span>
                    <span className="text-bone">{TYRES[v.tyre].label}</span> {TYRES[v.tyre].note.toLowerCase()}. {v.cells} energy cell{v.cells === 1 ? "" : "s"}
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    {v.gear.map((g) => (
                      <span key={g.id} className="rounded px-1.5 text-ink" style={{ background: hex(GEAR[g.id].color), opacity: g.cool > 0 ? 0.5 : 1 }} title={GEAR[g.id].note}>
                        {GEAR[g.id].label}
                        {g.charges < 90 ? ` ${g.charges}` : ""}
                      </span>
                    ))}
                    {v.shield && <span className="rounded bg-[#4fd8c0] px-1.5 text-ink">Reactive plate</span>}
                  </span>
                  <span>
                    {v.stats.evades} dodged, {v.stats.wrecks} wrecked, {v.stats.sonar} pings
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

const TONE = { info: "#d9d3c3", bad: "#ff8a70", good: "#a9d48c", ping: "#8fdcea" };
export function Feed({ engine }: { engine: Engine }) {
  const sim = engine.sim!;
  return (
    <ul className="flex flex-col items-end gap-0.5 text-right text-[15px] leading-tight" style={{ textShadow: "0 1px 3px #000d" }}>
      {sim.feed.slice(-6).map((f) => (
        <li key={f.id} style={{ color: TONE[f.tone], opacity: Math.max(0.25, 1 - Math.max(0, sim.time - f.t - 7) / 8) }}>
          {f.text}
        </li>
      ))}
    </ul>
  );
}

export function Results({ engine, onAgain, onStay }: { engine: Engine; onAgain: () => void; onStay: () => void }) {
  const sim = engine.sim!;
  const list = sim.runners
    .filter((r) => r.v.finished >= 0)
    .sort((a, b) => a.v.finished - a.v.born - b.v.finished + b.v.born)
    .slice(0, 10);
  return (
    <div className="panel pointer-events-auto w-[min(92vw,420px)] p-5">
      <h2 className="text-3xl font-bold">{list[0].v.name} wins</h2>
      <p className="mt-1 text-dim">
        {sim.finishers} of {sim.runners.length - sim.waiting} drivers made it out.
      </p>
      <ol className="mt-3 flex flex-col gap-1">
        {list.map((r, i) => (
          <li key={r.v.id} className="flex items-baseline gap-3 text-[17px]">
            <span className="w-5 text-right font-mono text-[13px] text-dim">{i + 1}</span>
            <span className="flex-1">{r.v.name}</span>
            <span className="text-[15px] text-dim">
              {r.v.stats.evades} dodged, {r.v.stats.wrecks} wrecked
            </span>
            <span className="w-14 text-right font-mono text-[14px]">{clock(r.v.finished - r.v.born)}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={onAgain} className="flex-1 rounded-md bg-amber py-2 text-lg font-bold text-ink hover:bg-[#ffb958]">
          Run a new seed
        </button>
        <button type="button" onClick={onStay} className="rounded-md bg-white/10 px-4 text-lg hover:bg-white/16">
          Keep watching
        </button>
      </div>
    </div>
  );
}
