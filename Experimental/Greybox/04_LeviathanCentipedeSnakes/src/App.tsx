import { useCallback, useEffect, useRef, useState } from "react";
import { Engine, type Focus, type Mode } from "./engine/engine";
import { type FeedItem, makePlan, type Snapshot } from "./engine/sim";
import { SPECIES } from "./engine/leviathan/species";
import { BIOMES } from "./engine/world";
import { Dossier, Feed, Field, Packs, RaceSetup, Transport } from "./ui/Hud";
import { cn } from "./utils/cn";

const params = new URLSearchParams(location.search);
const first = { seed: params.get("seed") || "salt-teeth-12", level: Math.min(5, Math.max(1, Number(params.get("level")) || 3)) };

function list(a: string[]) {
  return a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
}

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<Engine | null>(null);
  const [race, setRace] = useState(first);
  const [state, setState] = useState<"loading" | "live" | "failed">("loading");
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [mode, setMode] = useState<Mode>("broadcast");
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);
  const [sound, setSound] = useState(false);
  const [focus, setFocus] = useState<Focus>("face");
  const [jaws, setJaws] = useState(0.55);
  const [flare, setFlare] = useState(0.1);
  const [pick, setPick] = useState({ levi: 0, racer: 0 });
  const [sheet, setSheet] = useState<"field" | "packs" | null>(null);

  useEffect(() => {
    let e: Engine;
    try {
      e = new Engine(canvas.current!);
    } catch {
      setState("failed");
      return;
    }
    engine.current = e;
    e.onMode = setMode;
    e.onPause = setPaused;
    e.start();
    const t = setInterval(() => {
      const s = e.snapshot();
      if (!s) return;
      setSnap(s);
      setFeed([...(e.sim?.items ?? [])]);
      setPick((p) => (p.levi === e.levi && p.racer === e.racer ? p : { levi: e.levi, racer: e.racer }));
    }, 170);
    return () => {
      clearInterval(t);
      e.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    // Let the loading screen paint before the world build occupies the main thread.
    setState((s) => (s === "failed" ? s : "loading"));
    const t = setTimeout(() => {
      const e = engine.current;
      if (!e) return;
      e.load(race.seed, race.level);
      e.setPaused(false);
      if (e.mode !== "broadcast") e.setMode("broadcast");
      setSnap(e.snapshot());
      setState("live");
      const q = new URLSearchParams(location.search);
      q.set("seed", race.seed);
      q.set("level", String(race.level));
      try {
        history.replaceState(null, "", `?${q}`);
      } catch {
        /* sandboxed frames may refuse */
      }
    }, 60);
    return () => clearTimeout(t);
  }, [race]);

  const load = useCallback((seed: string, level: number) => {
    setSheet(null);
    setRace({ seed, level });
  }, []);
  const go = (m: Mode) => engine.current?.setMode(m);
  const pickLevi = (id: number) => {
    const e = engine.current;
    if (!e) return;
    e.levi = id;
    if (e.mode === "inspect") e.setFocus(e.focus);
    else e.setMode("leviathan");
    e.recut();
    setPick((p) => ({ ...p, levi: id }));
    setSheet(null);
  };
  const pickRacer = (id: number) => {
    const e = engine.current;
    if (!e) return;
    e.racer = id;
    e.setMode("racer");
    e.recut();
    setPick((p) => ({ ...p, racer: id }));
    setSheet(null);
  };

  const plan = state === "loading" ? makePlan(race.seed, race.level) : null;
  const subject = snap?.levis[pick.levi];
  const hold = (code: string) => ({
    onPointerDown: () => engine.current?.press(code, true),
    onPointerUp: () => engine.current?.press(code, false),
    onPointerLeave: () => engine.current?.press(code, false),
  });

  return (
    <main className="fixed inset-0 select-none">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />

      {state === "live" && snap && (
        <div className="pointer-events-none absolute inset-0">
          <aside className={cn("scrim-l pointer-events-auto absolute inset-y-0 left-0 w-[270px] p-4 pr-8 max-md:hidden", sheet === "field" && "max-md:z-20 max-md:block max-md:w-full max-md:bg-ink/95 max-md:pt-14")}>
            <Field snap={snap} engine={engine} active={mode === "racer" ? pick.racer : null} onPick={pickRacer} />
          </aside>

          <aside className={cn("scrim-r pointer-events-auto absolute inset-y-0 right-0 flex w-[344px] flex-col gap-4 py-4 pr-3 pl-10 max-md:hidden", sheet === "packs" && "max-md:z-20 max-md:flex max-md:w-full max-md:bg-ink/95 max-md:pt-14 max-md:pl-3")}>
            <RaceSetup seed={race.seed} level={race.level} onLoad={load} />
            <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
              {mode === "inspect" && subject ? (
                <Dossier
                  l={subject}
                  focus={focus}
                  jaws={jaws}
                  flare={flare}
                  onFocus={(f) => {
                    setFocus(f);
                    engine.current?.setFocus(f);
                  }}
                  onJaws={(v) => {
                    setJaws(v);
                    if (engine.current) engine.current.jaws = v;
                  }}
                  onFlare={(v) => {
                    setFlare(v);
                    if (engine.current) engine.current.flare = v;
                  }}
                />
              ) : (
                <Packs snap={snap} active={mode === "leviathan" ? pick.levi : null} onPick={pickLevi} />
              )}
            </div>
            <div className="shrink-0">
              <Feed items={feed} />
              <p className="num cond mt-2 px-2 text-[12.5px] text-dim">
                {Math.round(snap.share * 100)}% of time hunting · {snap.stats.strikes} strikes · {snap.stats.wrecks} wrecks · {snap.stats.escapes} escapes
              </p>
            </div>
          </aside>

          <div className="absolute top-3 right-3 left-3 z-30 flex justify-between md:hidden">
            {(["field", "packs"] as const).map((k) => (
              <button key={k} aria-pressed={sheet === k} onClick={() => setSheet(sheet === k ? null : k)} className={cn("pointer-events-auto h-10 rounded-[4px] bg-ink/85 px-4 text-[14px] font-semibold", sheet === k && "bg-chalk text-ink")}>
                {sheet === k ? "Close" : k === "field" ? "Running order" : "Leviathans"}
              </button>
            ))}
          </div>

          {mode === "free" && (
            <div className="pointer-events-auto absolute bottom-20 left-4 hidden grid-cols-3 gap-1 [@media(pointer:coarse)]:grid" aria-label="Flight controls">
              {(
                [
                  ["KeyQ", "Down"],
                  ["KeyW", "Fwd"],
                  ["KeyE", "Up"],
                  ["KeyA", "Left"],
                  ["KeyS", "Back"],
                  ["KeyD", "Right"],
                ] as const
              ).map(([c, t]) => (
                <button key={c} {...hold(c)} className="h-12 w-14 rounded-[4px] bg-ink/80 text-[13px] font-semibold active:bg-chalk active:text-ink">
                  {t}
                </button>
              ))}
            </div>
          )}

          {snap.countdown > 0 && !paused && (
            <div className="absolute inset-0 grid place-items-center" aria-live="polite">
              <span className="slab num text-[min(38vh,300px)] text-chalk [text-shadow:0_4px_40px_rgb(0_0_0/.45)]">{Math.ceil(Math.min(3, snap.countdown))}</span>
            </div>
          )}

          <div className={cn("absolute inset-x-2 bottom-3 flex justify-center md:left-[270px] md:right-[344px]", sheet && "max-md:hidden")}>
            <Transport
              mode={mode}
              paused={paused}
              rate={rate}
              sound={sound}
              onSound={() => setSound(engine.current?.sound.toggle() ?? false)}
              onMode={go}
              onPause={() => engine.current?.togglePause()}
              onRate={() => {
                const n = rate === 1 ? 0.5 : rate === 0.5 ? 0.25 : 1;
                setRate(n);
                if (engine.current) engine.current.rate = n;
              }}
              onCycle={(d) => engine.current?.cycle(d)}
            />
          </div>
        </div>
      )}

      {plan && (
        <div className="absolute inset-0 grid content-end bg-ink p-6 md:p-12" role="status">
          <h1 className="slab text-[clamp(52px,11vw,150px)]">Leviathan Circuit</h1>
          <p className="mt-5 max-w-[56ch] text-[17px] leading-snug text-chalk">
            Building {list(plan.biomes.map((b) => BIOMES[b].name))}.
          </p>
          <p className="mt-1.5 max-w-[56ch] text-[17px] leading-snug text-dim">Under the road: {list(plan.packs.map((p) => `${p.count} ${SPECIES[p.species].name}${p.count > 1 ? "s" : ""}`))}.</p>
        </div>
      )}
      {state === "failed" && (
        <div className="absolute inset-0 grid content-end bg-ink p-6 md:p-12" role="alert">
          <h1 className="slab text-[clamp(44px,9vw,110px)]">No WebGL here</h1>
          <p className="mt-4 max-w-[52ch] text-[17px] text-dim">The race renders with WebGL 2. Turn on hardware acceleration in your browser settings, or open this page in a current version of Chrome, Edge, Firefox or Safari.</p>
        </div>
      )}
    </main>
  );
}
