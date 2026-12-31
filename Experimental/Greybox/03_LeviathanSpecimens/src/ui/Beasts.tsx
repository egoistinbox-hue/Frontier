import type { Engine, Hud } from "@/game/engine";
import { ABILITIES, SPECIES, SPECIES_IDS, type SpeciesId } from "@/game/creatures/species";
import type { Part } from "@/game/render/camera";
import { ACT_LABEL, STYLE_LABEL, type Leviathan } from "@/game/sim/leviathan";
import { cn } from "@/utils/cn";
import { Bar, Btn, hex, Slider } from "./parts";

const PARTS: [Part, string][] = [
  ["maw", "Maw"],
  ["neck", "Neck"],
  ["mid", "Body"],
  ["tail", "Tail"],
];
const SRC = { sight: "saw", sound: "heard", seismic: "felt", pack: "was told about", echo: "echo-located", ruts: "tracked the ruts of" };
const ROLE = { striker: "Its turn to strike", ring: "Bars a way out" };

export function Anatomy({ engine, hud }: { engine: Engine; hud: Hud }) {
  const q = hud.inspect;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-1" role="group" aria-label="Look at">
        {PARTS.map(([id, label]) => (
          <Btn key={id} on={hud.mode === "inspect" && q.part === id} onClick={() => engine.setPart(id)} className="flex-1 px-1">
            {label}
          </Btn>
        ))}
      </div>
      <Slider label="Lift armour" value={q.explode} onChange={(v) => engine.setInspect({ explode: v })} />
      <Slider label="Work the jaws" value={q.jaw ?? 0} onChange={(v) => engine.setInspect({ jaw: v })} />
      {q.jaw !== null && (
        <button type="button" onClick={() => engine.setInspect({ jaw: null })} className="self-start text-[14px] text-dim underline underline-offset-2 hover:text-bone">
          Let it move its own jaws
        </button>
      )}
    </div>
  );
}

function Mind({ engine, l }: { engine: Engine; l: Leviathan }) {
  const sim = engine.sim!,
    now = l.level.time;
  const role = sim.packs[l.level.spec.id].roles.get(l.id);
  const tracks = [...l.tracks.values()].filter((t) => t.aware > 0.3).sort((a, b) => +(b.id === l.lock?.id) - +(a.id === l.lock?.id) || b.aware - a.aware);
  return (
    <div className="flex flex-col gap-2 text-[15px]">
      {l.lock && (
        <p>
          Locked on <span className="font-bold text-alarm">{sim.runners[l.lock.id].v.name}</span> for {Math.round(now - l.lock.since)}s
          {role && <span className="text-dim">. {ROLE[role.id]}.</span>}
          {l.plan && l.plan.max > 1 && (
            <span className="text-dim">
              {" "}
              {STYLE_LABEL[l.plan.style]} {l.plan.tries + 1} of {l.plan.max}, then a different approach.
            </span>
          )}
        </p>
      )}
      <div className="flex flex-col gap-1">
        {l.scores.slice(0, 4).map((s) => (
          <div key={s.act} className="grid grid-cols-[9.5rem_1fr] items-center gap-2">
            <span className={cn("truncate", s.act === l.act ? "text-bone" : "text-dim")}>{ACT_LABEL[s.act]}</span>
            <Bar v={s.v / 1.3} color={s.act === l.act ? "#f2a33a" : "#8d8a7c"} />
          </div>
        ))}
      </div>
      <ul className="flex flex-col gap-0.5 text-dim">
        {tracks.length === 0 && <li>Knows of no one right now.</li>}
        {tracks.slice(0, 3).map((t) => (
          <li key={t.id}>
            {t.seen ? "Sees" : `Last ${SRC[t.src]}`} <span className="text-bone">{sim.runners[t.id].v.name}</span>
            {t.seen ? " now" : ` ${Math.max(0, now - t.t).toFixed(0)}s ago`}
          </li>
        ))}
        {tracks.length > 3 && <li>and {tracks.length - 3} more</li>}
      </ul>
    </div>
  );
}

export function Creatures({ engine, hud }: { engine: Engine; hud: Hud }) {
  const sim = engine.sim!,
    list = sim.leviathans(hud.view),
    squads = sim.packs[hud.view].squads.filter((q) => q.ids.length > 1);
  return (
    <>
      {squads.map((q) => (
        <p key={q.prey} className="px-2 pb-1 text-[15px] leading-snug text-dim">
          {q.ids.length} hunting <span className="text-alarm">{sim.runners[q.prey].v.name}</span> together
          {q.r > 0 && <span>, {Math.round(q.closed * 100)}% of the ways out closed</span>}
        </p>
      ))}
      <ul className="flex flex-col">
        {list.map((l) => {
          const on = hud.sel?.type === "lev" && hud.sel.id === l.id;
          return (
            <li key={l.id}>
              <button type="button" onClick={() => engine.select(on ? null : { type: "lev", id: l.id })} className={cn("w-full rounded-md px-2 py-1.5 text-left", on ? "bg-white/14" : "hover:bg-white/8")}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-[18px] font-bold">{l.genome.name}</span>
                  <span className="truncate text-[14px] text-dim">{l.lock ? `locked on ${sim.runners[l.lock.id].v.name}` : `${Math.round(l.length)} m`}</span>
                </span>
                <span className="block text-[15px]" style={{ color: l.threat > 0.6 ? "#ff8a70" : "#a9a696" }}>
                  {l.describe()}
                </span>
              </button>
              {on && (
                <div className="flex flex-col gap-3 px-2 pb-3 pt-1">
                  <Anatomy engine={engine} hud={hud} />
                  <Mind engine={engine} l={l} />
                  <ul className="flex flex-col gap-1 text-[14px] leading-snug text-dim">
                    <li>
                      {Math.round(l.length)} m long, sees {Math.round(l.fovNow())}° to {Math.round(l.sightNow())} m
                    </li>
                    {l.genome.abilities.map((a) => (
                      <li key={a}>
                        <span className="text-bone">{ABILITIES[a].label}.</span> {ABILITIES[a].note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Turntable for every species, independent of the run's cast. */
export function Bay({ engine, hud }: { engine: Engine; hud: Hud }) {
  const id = hud.bay!,
    s = SPECIES[id],
    g = engine.bayGenome();
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto flex flex-wrap gap-1 panel p-1" role="group" aria-label="Species">
          {SPECIES_IDS.map((q: SpeciesId) => (
            <Btn key={q} on={q === id} onClick={() => engine.openBay(q)}>
              {SPECIES[q].name}
            </Btn>
          ))}
        </div>
        <Btn tone="solid" onClick={() => engine.openBay(null)} className="pointer-events-auto">
          Back to the race
        </Btn>
      </div>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-[30rem]" style={{ textShadow: "0 1px 6px #000a" }}>
          <h2 className="text-5xl font-bold leading-none md:text-6xl">{s.name}</h2>
          <p className="mt-3 text-[18px] leading-snug">{s.maw}.</p>
          <p className="mt-1 text-[17px] leading-snug text-dim">{s.body}.</p>
        </div>
        <div className="panel pointer-events-auto w-full p-3 md:w-80">
          <Anatomy engine={engine} hud={hud} />
          {g && (
            <div className="mt-2 flex items-center gap-1.5">
              {g.paint.map((c, i) => (
                <span key={i} className="h-4 flex-1 rounded-sm" style={{ background: hex(c) }} />
              ))}
            </div>
          )}
          <Btn onClick={() => engine.openBay(id, String(Math.random()))} className="mt-2 w-full bg-white/8">
            Another individual
          </Btn>
        </div>
      </div>
    </div>
  );
}
