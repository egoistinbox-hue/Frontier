import { useState, type ReactNode, type RefObject } from "react";
import type { Engine, Focus, Mode } from "../engine/engine";
import { SPECIES } from "../engine/leviathan/species";
import type { FeedItem, Snapshot } from "../engine/sim";
import { cn } from "../utils/cn";
import { CircuitMap } from "./Map";

export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
export const LEVELS = ["Rookie", "Club", "Pro", "Elite", "Extinction"];

type Row = Snapshot["racers"][number];
type Levi = Snapshot["levis"][number];

function status(r: Row): [string, string] {
  if (r.held) return ["In jaws", "text-stop"];
  if (!r.alive) return ["Wrecked", "text-stop"];
  if (r.hidden) return ["Hiding", "text-dim"];
  if (r.hunted) return ["Hunted", "text-flag"];
  if (r.route) return ["Detour", "text-dim"];
  return [`${r.hp}%`, "text-dim num"];
}

export function Field({ snap, engine, active, onPick }: { snap: Snapshot; engine: RefObject<Engine | null>; active: number | null; onPick: (id: number) => void }) {
  return (
    <section aria-label="Running order" className="flex h-full min-h-0 flex-col">
      <h1 className="slab text-[30px]">Leviathan Circuit</h1>
      <p className="num mt-1.5 text-dim">
        Lap {Math.max(1, snap.lead)} · {clock(snap.time)} · {(snap.length / 1000).toFixed(1)} km loop
      </p>
      <ol className="thin-scroll cond mt-3 -ml-2 min-h-0 flex-1 overflow-y-auto pr-2">
        {snap.racers.map((r) => {
          const [text, tone] = status(r),
            on = active === r.id;
          return (
            <li key={r.id}>
              <button
                onClick={() => onPick(r.id)}
                aria-pressed={on}
                className={cn("num grid h-[21px] w-full [@media(max-height:770px)]:h-[19px] grid-cols-[20px_10px_1fr_auto] items-center gap-2 rounded-[3px] px-2 text-left text-[13.5px] hover:bg-chalk/15", on && "bg-chalk text-ink hover:bg-chalk", !r.alive && !on && "opacity-60")}
              >
                <span className="text-right font-semibold">{r.place}</span>
                <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: `#${r.paint.toString(16).padStart(6, "0")}` }} />
                <span className="truncate font-medium">{r.name}</span>
                <span className={cn("text-[12.5px]", on ? "text-ink/75" : tone)}>{text}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 hidden shrink-0 [@media(min-height:700px)]:block">
        <CircuitMap engine={engine} />
      </div>
    </section>
  );
}

const TONE: Partial<Record<Levi["state"], string>> = { strike: "text-stop", feeding: "text-stop", breach: "text-flag", chase: "text-flag", herd: "text-flag", intercept: "text-flag", block: "text-flag", ambush: "text-flag" };

export function Packs({ snap, active, onPick }: { snap: Snapshot; active: number | null; onPick: (id: number) => void }) {
  return (
    <section aria-label="Leviathan packs" className="cond">
      {snap.packs.map((p) => (
        <div key={p.id} className="mb-3.5">
          <h2 className="flex items-baseline gap-2 px-2 text-[15px] font-bold">
            <span className="h-2.5 w-2.5 shrink-0 translate-y-[1px] rounded-full" style={{ background: SPECIES[p.species].chart }} />
            {p.name}
            <span className="ml-auto text-[12.5px] font-normal text-dim">{p.plan}</span>
          </h2>
          <ul className="mt-0.5">
            {snap.levis
              .filter((l) => l.pack === p.id)
              .map((l) => {
                const on = active === l.id;
                return (
                  <li key={l.id}>
                    <button
                      onClick={() => onPick(l.id)}
                      aria-pressed={on}
                      className={cn("num flex h-[22px] w-full items-center gap-2 rounded-[3px] pr-2 pl-[26px] text-left text-[13px] hover:bg-chalk/15", on && "bg-chalk text-ink hover:bg-chalk")}
                    >
                      <span className={cn("truncate font-medium", !on && (TONE[l.state] ?? "text-chalk"))}>
                        {l.label}
                        {l.target ? ` ${l.target}` : ""}
                      </span>
                      <span className={cn("ml-auto shrink-0 text-[12.5px]", on ? "text-ink/70" : "text-dim")}>{l.state === "dormant" ? l.place : `${l.speed} km/h`}</span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </section>
  );
}

const FEED_TONE: Record<FeedItem["kind"], string> = { wake: "text-flag", ambush: "text-flag", wreck: "text-stop", clash: "text-chalk", tower: "text-chalk", shield: "text-chalk", lap: "text-chalk", info: "text-dim" };
export function Feed({ items }: { items: FeedItem[] }) {
  return (
    <ol aria-label="Race events" className="cond flex flex-col gap-0.5 px-2 text-[13px]">
      {items.slice(-6).map((f, i, a) => (
        <li key={f.id} className="num flex gap-2" style={{ opacity: 0.55 + 0.45 * ((i + 1) / a.length) }}>
          <span className="w-8 shrink-0 text-right text-dim">{clock(f.time)}</span>
          <span className={FEED_TONE[f.kind]}>{f.text}</span>
        </li>
      ))}
    </ol>
  );
}

function Seg<V extends string>({ value, options, onChange, label }: { value: V | null; options: [V, string][]; onChange: (v: V) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex">
      {options.map(([v, t]) => (
        <button key={v} aria-pressed={value === v} onClick={() => onChange(v)} className={cn("h-9 rounded-[4px] px-2.5 text-[13.5px] font-semibold whitespace-nowrap hover:bg-chalk/15", value === v && "bg-chalk text-ink hover:bg-chalk")}>
          {t}
        </button>
      ))}
    </div>
  );
}

const MODES: [Mode, string][] = [
  ["broadcast", "Broadcast"],
  ["leviathan", "Leviathan"],
  ["racer", "Racer"],
  ["free", "Free fly"],
  ["inspect", "Inspect"],
];
const HINT: Record<Mode, string> = {
  broadcast: "Following the closest pursuit. Press W, A, S or D to take the camera.",
  leviathan: "Drag to orbit, scroll to zoom, [ and ] to switch.",
  racer: "Drag to orbit, scroll to zoom, [ and ] to switch.",
  free: "WASD to fly, Q and E for height, Shift for speed, drag to look, scroll sets pace.",
  inspect: "Drag to orbit, scroll to zoom. WASD flies out from here.",
};

export function Transport({ mode, paused, rate, sound, onMode, onPause, onRate, onSound, onCycle }: { mode: Mode; paused: boolean; rate: number; sound: boolean; onSound: () => void; onMode: (m: Mode) => void; onPause: () => void; onRate: () => void; onCycle: (d: number) => void }) {
  const cyc = mode === "leviathan" || mode === "racer" || mode === "inspect";
  const key = "h-9 rounded-[4px] px-2.5 text-[13.5px] font-semibold whitespace-nowrap hover:bg-chalk/15 disabled:opacity-35 disabled:hover:bg-transparent";
  return (
    <div className="flex max-w-full flex-col items-center gap-1.5">
      <p className="hidden rounded-[3px] bg-ink/70 px-2 py-0.5 text-[12.5px] text-chalk md:block">{HINT[mode]}</p>
      <div className="thin-scroll pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-md bg-ink/88 p-1">
        <Seg label="Camera" value={mode} options={MODES} onChange={onMode} />
        <span className="mx-1 h-5 w-px shrink-0 bg-chalk/25" />
        <button className={key} disabled={!cyc} onClick={() => onCycle(-1)} aria-label="Previous subject">
          ‹
        </button>
        <button className={key} disabled={!cyc} onClick={() => onCycle(1)} aria-label="Next subject">
          ›
        </button>
        <button className={cn(key, "w-[74px]", paused && "bg-flag text-ink hover:bg-flag")} onClick={onPause} aria-pressed={paused}>
          {paused ? "Resume" : "Pause"}
        </button>
        <button className={cn(key, "num w-[52px]")} onClick={onRate} aria-label={`Playback speed ${rate}`}>
          {rate === 1 ? "1×" : rate === 0.25 ? "¼×" : "½×"}
        </button>
        <button className={cn(key, "w-[66px]")} onClick={onSound}>
          {sound ? "Mute" : "Sound"}
        </button>
      </div>
    </div>
  );
}

export function RaceSetup({ seed, level, onLoad }: { seed: string; level: number; onLoad: (seed: string, level: number) => void }) {
  const [text, setText] = useState(seed);
  const [known, setKnown] = useState(seed);
  if (known !== seed) {
    setKnown(seed);
    setText(seed);
  }
  const field = "h-8 rounded-[4px] bg-chalk/12 px-2 text-[13px] text-chalk hover:bg-chalk/18";
  return (
    <form
      className="grid grid-cols-[1fr_auto] gap-1.5 px-2"
      onSubmit={(e) => {
        e.preventDefault();
        onLoad(text.trim() || seed, level);
      }}
    >
      <label className="contents">
        <span className="sr-only">Seed</span>
        <input value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} maxLength={28} className={cn(field, "min-w-0")} aria-label="Seed" />
      </label>
      <select value={level} onChange={(e) => onLoad(seed, Number(e.target.value))} className={field} aria-label="Difficulty">
        {LEVELS.map((l, i) => (
          <option key={l} value={i + 1}>
            {l}
          </option>
        ))}
      </select>
      <button type="submit" className="h-8 rounded-[4px] bg-chalk/12 text-[13px] font-semibold hover:bg-chalk/22">
        Load this seed
      </button>
      <button type="button" onClick={() => onLoad(randomSeed(), level)} className="h-8 rounded-[4px] bg-chalk px-3 text-[13px] font-semibold text-ink hover:bg-white">
        New race
      </button>
    </form>
  );
}
const A = ["dune", "salt", "iron", "cold", "ember", "tide", "bone", "storm", "glass", "hollow", "rust", "ash"],
  B = ["gate", "teeth", "road", "reach", "spine", "maw", "shelf", "wake", "coil", "drift"];
export const randomSeed = () => `${A[Math.floor(Math.random() * A.length)]}-${B[Math.floor(Math.random() * B.length)]}-${Math.floor(Math.random() * 90 + 10)}`;

const PARTS: [Focus, string][] = [
  ["face", "Face"],
  ["mouth", "Mouth"],
  ["scales", "Scales"],
  ["body", "Body"],
  ["tail", "Tail"],
];
function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[74px_1fr] gap-2 py-[3px]">
      <dt className="text-dim">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}
export function Dossier({ l, focus, jaws, flare, onFocus, onJaws, onFlare }: { l: Levi; focus: Focus; jaws: number; flare: number; onFocus: (f: Focus) => void; onJaws: (v: number) => void; onFlare: (v: number) => void }) {
  const s = SPECIES[l.species],
    [sight, hear, feel] = s.senses,
    best = Math.max(sight, hear, feel);
  const sense = best === sight ? "Sight" : best === hear ? "Sound" : "Ground vibration";
  return (
    <section aria-label={`${s.name} close-up`} className="px-2">
      <h2 className="slab text-[34px]">{s.name}</h2>
      <p className="mt-1 text-dim">{s.latin}</p>
      <p className="mt-3 max-w-[34ch] text-[14px] leading-snug">{s.note}</p>
      <dl className="num mt-3 text-[13px]">
        <Fact term="Mouth">{s.mouth}</Fact>
        <Fact term="Length">{l.length} m</Fact>
        <Fact term="Hunts by">
          {sense}, {best} m
        </Fact>
        <Fact term="Carries">{l.abilities.join(", ")}</Fact>
        <Fact term="Doing">
          {l.label}
          {l.target ? ` ${l.target}` : ""}
        </Fact>
      </dl>
      <div className="mt-4 -ml-1 flex flex-wrap">
        <Seg label="Close-up" value={focus} options={PARTS} onChange={onFocus} />
      </div>
      <label className="mt-3 grid grid-cols-[74px_1fr] items-center gap-2">
        <span className="text-dim">Jaws</span>
        <input type="range" min={0} max={1} step={0.01} value={jaws} onChange={(e) => onJaws(Number(e.target.value))} />
      </label>
      <label className="grid grid-cols-[74px_1fr] items-center gap-2">
        <span className="text-dim">Scale lift</span>
        <input type="range" min={0} max={1} step={0.01} value={flare} onChange={(e) => onFlare(Number(e.target.value))} />
      </label>
    </section>
  );
}
