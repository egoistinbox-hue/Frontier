import { useCallback, useEffect, useRef, useState } from "react";
import { Engine, type Hud, type Toggles } from "@/game/engine";
import type { CamMode } from "@/game/render/camera";
import type { SimOptions } from "@/game/sim/sim";
import { BIOMES, DIFFICULTIES, type DifficultyId } from "@/game/world/data";
import { Bay, Creatures } from "@/ui/Beasts";
import { MiniMap } from "@/ui/MiniMap";
import { Btn, clock } from "@/ui/parts";
import { Drivers, Feed, Network, Results } from "@/ui/Race";
import { cn } from "@/utils/cn";

const WORDS = ["saltmaw", "ironwake", "cindertide", "hollowdeep", "gravelsong", "blackfathom", "rustbloom", "stormgullet", "ashcoil", "tidebreak", "lowbell", "dustcrown"];
const fresh = () => WORDS[Math.floor(Math.random() * WORDS.length)] + "-" + Math.floor(Math.random() * 9000 + 1000);
const MODES: [CamMode, string, string][] = [
  ["director", "Director", "Automatic camera (1)"],
  ["fly", "Free fly", "WASD to move, E and Q for up and down, Shift for speed (2)"],
  ["follow", "Follow", "Orbit the selected creature or driver (3)"],
  ["inspect", "Inspect", "Close-up orbit with anatomy controls (4)"],
];
const LAYERS: [keyof Toggles, string, string][] = [
  ["sight", "Vision", "Occluded view cones and hearing range (V)"],
  ["mind", "Memory", "Last known positions, routes and pack roles (M)"],
  ["belief", "Search map", "Where the pack thinks prey is hiding (B)"],
  ["xray", "X-ray", "Show creatures through the ground (X)"],
  ["labels", "Names", "Portal, driver and creature names (L)"],
];

const KEY: [string, string, keyof Toggles][] = [
  ["unaware", "#ffdb52", "sight"],
  ["suspicious", "#ff8052", "sight"],
  ["has seen prey", "#ff2416", "sight"],
  ["heard", "#5abfff", "mind"],
  ["felt or tracked", "#ffb233", "mind"],
  ["told by the pack", "#bf73ff", "mind"],
  ["locked on", "#ff3820", "mind"],
  ["ring", "#ff8026", "mind"],
];

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    tags = useRef<HTMLDivElement>(null),
    ref = useRef<Engine | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [setup, setSetup] = useState(false);
  const [help, setHelp] = useState(false);
  const [clean, setClean] = useState(false);
  const [stay, setStay] = useState(false);
  const [side, setSide] = useState<"none" | "race" | "beasts">("none");
  const [fail, setFail] = useState("");
  const [opt, setOpt] = useState<SimOptions>(() => {
    const q = new URLSearchParams(location.hash.slice(1));
    const d = q.get("difficulty") as DifficultyId;
    return { seed: q.get("seed") || fresh(), difficulty: d in DIFFICULTIES ? d : "hunt", adaptive: q.get("adaptive") !== "0", hearing: q.get("hearing") !== "0", runners: 20 };
  });

  const start = useCallback((o: SimOptions) => {
    setOpt(o);
    setSetup(false);
    setStay(false);
    try {
      history.replaceState(null, "", `#seed=${encodeURIComponent(o.seed)}&difficulty=${o.difficulty}${o.adaptive ? "" : "&adaptive=0"}${o.hearing ? "" : "&hearing=0"}`);
    } catch {
      // sandboxed frames may refuse; the seed is still shown on screen
    }
    void ref.current?.newRun(o);
  }, []);

  useEffect(() => {
    let e: Engine;
    try {
      e = new Engine(canvas.current!, tags.current!);
    } catch {
      setFail("This demo needs WebGL 2, which this browser or device has turned off.");
      return;
    }
    ref.current = e;
    (window as unknown as { __leviathan: Engine }).__leviathan = e;
    e.onHud = () => setHud(e.hud);
    start(opt);
    const key = (k: KeyboardEvent) => {
      const t = k.target as HTMLElement;
      if (k.code === "KeyH" && t.tagName !== "INPUT") setClean((c) => !c);
      if (k.code === "Escape") {
        setSetup(false);
        setHelp(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      e.dispose();
    };
    // the engine is created once; `opt` only seeds the first run
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const engine = ref.current,
    sim = engine?.sim;
  const ready = engine && hud && sim && !hud.loading;
  const spec = ready ? sim.levels[hud.view].spec : null;
  const st = ready ? engine.stats() : null;

  return (
    <div className="relative h-full w-full select-none overflow-hidden">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none outline-none" />
      <div ref={tags} className={cn("pointer-events-none absolute inset-0 overflow-hidden", clean && "hidden")} aria-hidden />

      {ready && !clean && !hud.bay && (
        <div className="pointer-events-none absolute inset-0">
          {/* left: the race */}
          <aside className={cn("panel scroll pointer-events-auto absolute left-3 top-3 w-72 p-3 lg:block", side === "race" ? "z-10 block" : "hidden")} style={{ maxHeight: "calc(100% - 5.5rem)" }}>
            <div className="flex items-baseline justify-between">
              <h1 className="text-[27px] font-bold leading-none">Leviathan</h1>
              <span className="font-mono text-[14px] text-dim">{clock(sim.time)}</span>
            </div>
            <p className="mt-0.5 truncate text-[15px] text-dim">
              {opt.seed}, {DIFFICULTIES[opt.difficulty].label.toLowerCase()}
              {opt.adaptive ? `, pressure ${sim.director.pressure.toFixed(2)}` : ""}
            </p>
            <Network engine={engine} hud={hud} />
            <Drivers engine={engine} hud={hud} />
            <div className="mt-2 hidden [@media(min-height:1020px)]:block">
              <MiniMap engine={engine} hud={hud} />
            </div>
          </aside>

          {/* right: the creatures of this level */}
          <aside className={cn("panel scroll pointer-events-auto absolute right-3 top-3 w-80 p-3 lg:block", side === "beasts" ? "z-10 block" : "hidden")} style={{ maxHeight: "calc(100% - 13.5rem)" }}>
            <div className="mb-1 flex items-baseline justify-between px-2">
              <h2 className="text-[22px] font-bold leading-tight">{spec!.name}</h2>
              <span className="text-[15px] text-dim">{BIOMES[spec!.biome].label}</span>
            </div>
            <p className="mb-1 px-2 text-[16px]">
              {sim.leviathans(hud.view).length} × {sim.leviathans(hud.view)[0].genome.strain.label}
            </p>
            <Creatures engine={engine} hud={hud} />
          </aside>

          <div className="absolute bottom-[4.7rem] right-4 hidden max-w-80 lg:block">
            <Feed engine={engine} />
          </div>

          {sim.over && !stay && (
            <div className="absolute inset-0 grid place-items-center">
              <Results engine={engine} onAgain={() => start({ ...opt, seed: fresh() })} onStay={() => setStay(true)} />
            </div>
          )}

          {/* dock */}
          <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-3">
            {(hud.toggles.mind || hud.toggles.sight) && (
              <p className="flex flex-wrap justify-center gap-x-4 text-[15px]" style={{ textShadow: "0 1px 3px #000e" }}>
                {KEY.filter((k) => hud.toggles[k[2]]).map(([label, color]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rotate-45" style={{ background: color }} />
                    {label}
                  </span>
                ))}
              </p>
            )}
            <div className="panel pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-x-1 gap-y-1 p-1.5">
              <Btn onClick={() => engine.setPaused(!hud.paused)} on={hud.paused} title="Pause or resume (Space)" className="w-20 font-bold">
                {hud.paused ? "Resume" : "Pause"}
              </Btn>
              {[0.25, 1, 2].map((s) => (
                <Btn key={s} on={hud.speed === s} onClick={() => engine.setSpeed(s)} className="px-2 font-mono text-[13px]">
                  {s}x
                </Btn>
              ))}
              <span className="mx-1 h-6 w-px bg-line" />
              {MODES.map(([m, l, t]) => (
                <Btn key={m} on={hud.mode === m} onClick={() => engine.setMode(m)} title={t}>
                  {l}
                </Btn>
              ))}
              <span className="mx-1 h-6 w-px bg-line" />
              {LAYERS.map(([k, l, t]) => (
                <button key={k} type="button" title={t} aria-pressed={hud.toggles[k]} onClick={() => engine.toggle(k)} className={cn("rounded-md px-2.5 py-1.5 text-[16px] leading-tight", hud.toggles[k] ? "bg-tide/20 text-tide" : "text-dim hover:bg-white/12 hover:text-bone")}>
                  {l}
                </button>
              ))}
              <span className="mx-1 h-6 w-px bg-line" />
              <Btn onClick={() => engine.openBay("reaver")} title="Turntable for all six species">
                Specimens
              </Btn>
              <Btn onClick={() => setSetup(true)}>New run</Btn>
              <Btn onClick={() => setHelp(true)} title="Controls and how the hunters think">
                Help
              </Btn>
              <span className="flex gap-1 lg:hidden">
                <Btn on={side === "race"} onClick={() => setSide(side === "race" ? "none" : "race")}>
                  Drivers
                </Btn>
                <Btn on={side === "beasts"} onClick={() => setSide(side === "beasts" ? "none" : "beasts")}>
                  Creatures
                </Btn>
              </span>
            </div>
          </div>
        </div>
      )}

      {ready && !clean && hud.bay && <Bay engine={engine} hud={hud} />}
      {setup && <Setup opt={opt} onStart={start} onClose={() => setSetup(false)} />}
      {help && <Help onClose={() => setHelp(false)} stats={st} fps={hud?.fps ?? 0} scale={hud?.scale ?? 1} />}

      {(!ready || fail) && (
        <div className="absolute inset-0 flex flex-col justify-end bg-[#101214] p-8 md:p-14">
          <h1 className="text-[18vw] font-bold leading-[0.8] text-bone md:text-[12vw]">Leviathan</h1>
          {fail ? (
            <p className="mt-6 text-xl">{fail}</p>
          ) : (
            <div className="mt-6 max-w-md">
              <span className="block h-1.5 overflow-hidden rounded-full bg-white/12">
                <span className="block h-full rounded-full bg-amber transition-[width] duration-200" style={{ width: `${(hud?.loading?.at ?? 0.02) * 100}%` }} />
              </span>
              <p className="mt-2 text-lg text-dim">{hud?.loading?.label ?? "Starting"}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Setup({ opt, onStart, onClose }: { opt: SimOptions; onStart: (o: SimOptions) => void; onClose: () => void }) {
  const [o, set] = useState(opt);
  return (
    <div className="absolute inset-0 z-20 grid place-items-center bg-black/55 p-4" onClick={onClose}>
      <form
        className="panel scroll max-h-full w-[min(94vw,460px)] !bg-[#1c2023] p-5"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onStart({ ...o, seed: o.seed.trim() || fresh() });
        }}
      >
        <h2 className="text-3xl font-bold">New run</h2>
        <label className="mt-4 block text-[16px] text-dim">
          Seed
          <span className="mt-1 flex gap-2">
            <input value={o.seed} onChange={(e) => set({ ...o, seed: e.target.value })} maxLength={40} spellCheck={false} className="min-w-0 flex-1 rounded-md bg-black/35 px-3 py-2 font-mono text-[15px] text-bone" />
            <Btn onClick={() => set({ ...o, seed: fresh() })} className="bg-white/10">
              Shuffle
            </Btn>
          </span>
        </label>
        <fieldset className="mt-4">
          <legend className="text-[16px] text-dim">Difficulty</legend>
          <div className="mt-1 grid gap-1">
            {(Object.keys(DIFFICULTIES) as DifficultyId[]).map((d) => (
              <label key={d} className={cn("flex cursor-pointer items-baseline gap-3 rounded-md px-3 py-1.5", o.difficulty === d ? "bg-bone text-ink" : "bg-white/6 hover:bg-white/12")}>
                <input type="radio" name="d" className="sr-only" checked={o.difficulty === d} onChange={() => set({ ...o, difficulty: d })} />
                <span className="w-20 text-lg font-bold">{DIFFICULTIES[d].label}</span>
                <span className="text-[15px] leading-tight opacity-80">{DIFFICULTIES[d].note}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-4 grid gap-2 text-[16px]">
          <label className="flex items-center gap-3">
            <input type="checkbox" className="h-4 w-4 accent-[#f2a33a]" checked={o.adaptive} onChange={(e) => set({ ...o, adaptive: e.target.checked })} />
            Adapt pressure to how well the drivers are doing
          </label>
          <label className="flex items-center gap-3">
            <input type="checkbox" className="h-4 w-4 accent-[#f2a33a]" checked={o.hearing} onChange={(e) => set({ ...o, hearing: e.target.checked })} />
            Creatures can hear engines and sonar
          </label>
          <label className="flex items-center gap-3">
            <input type="range" min={6} max={30} step={1} value={o.runners} onChange={(e) => set({ ...o, runners: +e.target.value })} className="w-40" />
            {o.runners} drivers on a level, {o.runners * 3} in the race
          </label>
        </div>
        <div className="mt-5 flex gap-2">
          <button type="submit" className="flex-1 rounded-md bg-amber py-2 text-lg font-bold text-ink hover:bg-[#ffb958]">
            Start
          </button>
          <Btn onClick={onClose} className="bg-white/10 px-5">
            Cancel
          </Btn>
        </div>
      </form>
    </div>
  );
}

function Help({ onClose, stats, fps, scale }: { onClose: () => void; stats: ReturnType<Engine["stats"]> | null; fps: number; scale: number }) {
  const K = ({ children }: { children: string }) => <kbd className="rounded bg-white/12 px-1.5 font-mono text-[13px]">{children}</kbd>;
  return (
    <div className="absolute inset-0 z-20 grid place-items-center bg-black/55 p-4" onClick={onClose}>
      <div className="panel scroll max-h-full w-[min(94vw,640px)] !bg-[#1c2023] p-6 text-[17px] leading-snug" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-3xl font-bold">Watching the hunt</h2>
        <div className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          <p>
            <K>W A S D</K> fly, <K>E</K> <K>Q</K> up and down
          </p>
          <p>
            <K>Shift</K> faster, scroll changes speed
          </p>
          <p>Drag to look or orbit, click to select</p>
          <p>
            <K>Space</K> pause, <K>H</K> hide the interface
          </p>
          <p>
            <K>1</K> to <K>4</K> camera modes
          </p>
          <p>
            <K>V</K> <K>M</K> <K>B</K> <K>X</K> <K>L</K> layers
          </p>
        </div>
        <h3 className="mt-5 text-xl font-bold">How the creatures hunt</h3>
        <div className="mt-1 flex flex-col gap-2 text-[#d9d3c3]">
          <p>
            <span className="font-bold text-bone">One prey at a time.</span> A creature commits to a single vehicle and only lets go if it is gone or nothing has confirmed it for a long while. Lost prey is followed by the ruts it leaves on soft ground. Rock, asphalt, ice and water keep no ruts.
          </p>
          <p>
            <span className="font-bold text-bone">Strikes from below.</span> Underground it feels the wheels turn and shadows them, then bursts up underneath. A miss goes straight back down for another try. After a few, it picks something else to suit the distance. Cutting the engine takes the tremor away.
          </p>
          <p>
            <span className="font-bold text-bone">Packs.</span> Creatures that are close together share one prey. One strikes while the others lie across the ways out, using cliffs and buildings as part of the ring. Turn on Memory to see who has which stretch.
          </p>
          <p>
            <span className="font-bold text-bone">No machine learning.</span> Behaviours are scored several times a second from what the creature has actually seen, heard or felt. Attacks that work get used more, and tricks the drivers repeat stop working.
          </p>
        </div>
        {stats && (
          <p className="mt-4 font-mono text-[13px] text-dim">
            {fps} fps, {Math.round(scale * 100)}% resolution, all levels simulated in {stats.ai.toFixed(2)} ms, {(stats.tris / 1e6).toFixed(2)}M triangles in {stats.calls} calls
          </p>
        )}
        <Btn tone="solid" onClick={onClose} className="mt-4">
          Got it
        </Btn>
      </div>
    </div>
  );
}
