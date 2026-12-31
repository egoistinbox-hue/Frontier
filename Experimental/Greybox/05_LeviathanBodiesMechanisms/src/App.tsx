import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine, type CamMode, type Snapshot } from './render/engine';
import { DIFFICULTY, type DiffId } from './sim/brain';
import { ABILITIES, SPECIES, SPECIES_IDS } from './sim/species';
import { Icon } from './ui/icons';
import { Inspector, Levels, Panel, Race, Results, RunSetup, View, clock } from './ui/panels';
import { cn } from './utils/cn';

const WORDS = ['ember', 'gallows', 'marrow', 'cobalt', 'harrow', 'tallow', 'vesper', 'anvil', 'brine', 'kestrel', 'ochre', 'sable', 'thorn', 'umbra', 'zinc', 'mire'];
const freshSeed = () => `${WORDS[Math.floor(Math.random() * WORDS.length)]}-${Math.floor(Math.random() * 900 + 100)}`;
const fromHash = () => {
  const q = new URLSearchParams(location.hash.slice(1)), d = q.get('level') as DiffId;
  return { seed: q.get('seed') || freshSeed(), diff: d in DIFFICULTY ? d : ('hunter' as DiffId) };
};
/** Keep the address shareable. Some embeds forbid history changes, which is fine. */
const remember = (seed: string, diff: string) => {
  try {
    history.replaceState(null, '', `#seed=${encodeURIComponent(seed)}&level=${diff}`);
  } catch {
    /* embedded without history access */
  }
};
const SPEEDS = [0.25, 0.5, 1, 2];
const CAMS: [CamMode, string, string][] = [['director', 'Director', 'film'], ['free', 'Fly', 'fly']];
type Side = 'race' | 'levels' | 'view' | 'run' | null;
const SIDES: [Exclude<Side, null>, string, string][] = [['race', 'Race', 'race'], ['levels', 'Levels', 'map'], ['view', 'View', 'view']];

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null), labels = useRef<HTMLDivElement>(null), eng = useRef<Engine | null>(null);
  const [s, setS] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [seed, setSeed] = useState(() => fromHash().seed);
  const [diff, setDiff] = useState<DiffId>(() => fromHash().diff);
  const [side, setSide] = useState<Side>(null);
  const [bare, setBare] = useState(false);
  const per = useRef(20);
  const [left, setLeft] = useState(20);

  const run = useCallback((sd: string, df: DiffId, n = per.current) => {
    per.current = n;
    const e = eng.current;
    if (!e) return;
    const v = sd.trim() || freshSeed();
    setSeed(v);
    setDiff(df);
    setBusy(true);
    setSide(null);
    remember(v, df);
    // Let the loading state paint before the level generator takes the thread.
    requestAnimationFrame(() => setTimeout(() => {
      e.newRun(v, df, n);
      setS(e.snapshot());
      setBusy(false);
    }, 30));
  }, []);

  useEffect(() => {
    let e: Engine | null = null, id = 0, start = 0;
    start = window.setTimeout(() => {
      try {
        e = eng.current = new Engine(canvas.current!, labels.current!);
      } catch (x) {
        console.error(x);
        setError('This demo needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration switched on.');
        return;
      }
      const h = fromHash();
      remember(seed, h.diff);
      e.newRun(seed, h.diff);
      e.start();
      e.onChange = () => e && setS(e.snapshot());
      setS(e.snapshot());
      setBusy(false);
      id = window.setInterval(() => e && setS(e.snapshot()), 200);
    }, 40);
    return () => {
      clearTimeout(start);
      clearInterval(id);
      e?.dispose();
      eng.current = null;
    };
    // The engine outlives renders; seed and difficulty are only read once here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const key = (x: KeyboardEvent) => {
      if ((x.target as HTMLElement).matches?.('input, select') || x.ctrlKey || x.metaKey || x.altKey) return;
      if (x.code === 'KeyU') setBare((b) => !b);
      if (x.code === 'Escape') (setSide(null), setBare(false));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  // Picking something in the world opens its card in the same slot as the other panels.
  const picked = s?.sel ? s.sel.kind + s.sel.id : '';
  useEffect(() => {
    if (picked) setSide(null);
  }, [picked]);

  const over = !!s?.over;
  useEffect(() => {
    if (!over) return;
    setLeft(20);
    const id = window.setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(id);
  }, [over]);
  useEffect(() => {
    if (over && left <= 0 && !busy) run(freshSeed(), diff);
  }, [left, over, busy, run, diff]);

  const e = eng.current, hangar = s?.mode === 'hangar';
  return (
    <main className="relative h-full w-full overflow-hidden">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none outline-none" aria-label="Simulation view" />
      <div ref={labels} className="labels pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" />

      {(busy || error) && (
        <div className={cn('absolute inset-0 z-20 grid place-items-center', error || !s ? 'bg-hull' : 'bg-hull/70')}>
          <div className="max-w-sm px-6 text-center" role="status">
            <h1 className="font-cond text-5xl font-bold">Leviathan Run</h1>
            <p className="mt-2 text-ash">{error || `Building the levels for ${seed}`}</p>
          </div>
        </div>
      )}

      {s && e && !hangar && !bare && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-3 p-3">
          <div className="flex min-h-0 flex-1 items-start justify-between gap-3">
            <div className={cn('[text-shadow:0_1px_6px_#000a]', (side || s.sel) && 'max-sm:hidden')}>
              <h1 className="font-cond text-3xl leading-none font-bold">{s.level.name}</h1>
              <p className="num mt-1">{clock(s.time)}, {s.level.racers} cars, {s.level.levs.length} {s.level.species}</p>
            </div>
            <div className="flex max-h-full min-h-0 [&>*]:pointer-events-auto">
              {side === 'race' && <Panel title="Race" sub={`${s.results.length} finished so far`} close={() => setSide(null)}><Race s={s} e={e} /></Panel>}
              {side === 'levels' && <Panel title="Levels" close={() => setSide(null)}><Levels s={s} e={e} /></Panel>}
              {side === 'view' && <Panel title="View" close={() => setSide(null)}><View s={s} e={e} /></Panel>}
              {side === 'run' && <Panel title="New run" close={() => setSide(null)}><RunSetup s={s} start={(sd, d, n) => run(sd.trim() || freshSeed(), d, n)} /></Panel>}
              {!side && s.sel && <Inspector s={s} close={() => (e.select(null), e.setMode('director'))} />}
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <ul className="flex flex-col items-center gap-1" aria-live="polite">
              {s.notes.filter((n) => s.time - n.t < 4 && n.lvl === s.view).slice(-2).map((n) => <li key={n.n} className="rounded-md bg-hull/75 px-2.5 py-1 text-[13px]">{n.text}</li>)}
            </ul>
            <div className="panel pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-0.5 p-1.5">
              <button className="btn" aria-pressed={s.paused} onClick={() => e.set({ paused: !s.paused })} title="Space" aria-label={s.paused ? 'Resume' : 'Pause'}><Icon n={s.paused ? 'play' : 'pause'} /></button>
              <button className="btn num w-11 px-0" onClick={() => e.set({ speed: SPEEDS[(SPEEDS.indexOf(s.speed) + 1) % SPEEDS.length] })} title="Change speed" aria-label={`Speed ${s.speed}, change`}>{s.speed === 0.25 ? '¼' : s.speed === 0.5 ? '½' : s.speed}×</button>
              <i className="mx-1.5 hidden h-5 w-px bg-bone/15 md:block" />
              {CAMS.map(([m, l, n]) => <button key={m} className="btn" aria-pressed={s.mode === m} aria-label={l} onClick={() => e.setMode(m)}><Icon n={n} /><span className="hidden md:inline">{l}</span></button>)}
              <button className="btn" onClick={() => e.inspect()} title="Freeze and move in on a head (F)" aria-label="Inspect"><Icon n="jaw" /><span className="hidden md:inline">Inspect</span></button>
              <i className="mx-1.5 hidden h-5 w-px bg-bone/15 md:block" />
              {SIDES.map(([k, l, n]) => <button key={k} className="btn" aria-pressed={side === k} aria-label={l} onClick={() => setSide(side === k ? null : k)}><Icon n={n} /><span className="hidden md:inline">{l}</span></button>)}
              <button className="btn" onClick={() => e.setMode('hangar')} title="Every species up close (H)" aria-label="Hangar"><Icon n="hangar" /><span className="hidden md:inline">Hangar</span></button>
              <button className="btn btn-main ml-1.5" onClick={() => setSide(side === 'run' ? null : 'run')} aria-label="New run"><Icon n="dice" /><span className="hidden md:inline">New run</span></button>
            </div>
          </div>
        </div>
      )}

      {s && e && hangar && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 [&>*]:pointer-events-auto">
          <div className="panel scroll max-h-[44vh] w-[300px] max-w-full self-start overflow-y-auto p-4">
            <h1 className="font-cond text-4xl leading-none font-bold">{SPECIES[s.hangar.species].name}</h1>
            <p className="mt-2">{SPECIES[s.hangar.species].mouth}.</p>
            <p className="mt-1.5 text-ash">{SPECIES[s.hangar.species].body}.</p>
            <h2 className="mt-3.5 mb-1 font-cond text-[15px] font-semibold">Always has</h2>
            {SPECIES[s.hangar.species].base.map((a) => <p key={a}><span className="font-medium">{ABILITIES[a].name}.</span> <span className="text-ash">{ABILITIES[a].what}.</span></p>)}
            <h2 className="mt-3 mb-1 font-cond text-[15px] font-semibold">May also have</h2>
            <p className="text-ash">{SPECIES[s.hangar.species].pool.map((a) => ABILITIES[a].name).join(', ')}</p>
          </div>
          <div className="panel flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 self-center p-1.5">
            <div className="flex flex-wrap items-center gap-0.5">{SPECIES_IDS.map((id) => <button key={id} className="btn" aria-pressed={s.hangar.species === id} onClick={() => (Object.assign(e.hangar, { species: id, livery: 0 }), setS(e.snapshot()))}>{SPECIES[id].name}</button>)}</div>
            <button className="btn" onClick={() => ((e.hangar.livery = (e.hangar.livery + 1) % s.hangar.liveries), setS(e.snapshot()))}>Paint: {s.hangar.liveryName}</button>
            <button className="btn" aria-pressed={s.hangar.auto} onClick={() => ((e.hangar.auto = !e.hangar.auto), setS(e.snapshot()))}>Animate</button>
            <label className="flex items-center gap-2 px-1"><span className="text-ash">Jaws</span><input type="range" min={0} max={1} step={0.01} value={s.hangar.gape} className="w-32" onChange={(x) => (Object.assign(e.hangar, { gape: +x.target.value, auto: false }), setS(e.snapshot()))} /></label>
            <button className="btn btn-main" onClick={() => e.setMode('director')}>Back to the run</button>
          </div>
        </div>
      )}

      {s && over && !hangar && <div className="absolute inset-0 z-10 grid place-items-center bg-hull/55 p-4"><Results s={s} left={left} next={() => run(freshSeed(), diff)} /></div>}
    </main>
  );
}
