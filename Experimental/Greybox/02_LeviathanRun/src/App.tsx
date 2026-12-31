import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine, type CamMode, type Snapshot } from './render/engine';
import { DIFFICULTY, type DiffId } from './sim/brain';
import { ABILITIES, SPECIES, SPECIES_IDS } from './sim/species';
import { Icon } from './ui/icons';
import { Help, Inspector, LevelMap, Results, Standings, clock } from './ui/panels';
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
const CAMS: [CamMode, string, string][] = [['director', 'Director', 'film'], ['follow', 'Follow', 'follow'], ['free', 'Free fly', 'fly']];

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null), labels = useRef<HTMLDivElement>(null), eng = useRef<Engine | null>(null);
  const [s, setS] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [seed, setSeed] = useState(() => fromHash().seed);
  const [diff, setDiff] = useState<DiffId>(() => fromHash().diff);
  const [help, setHelp] = useState(false);
  const [board, setBoard] = useState(() => window.innerWidth > 900);
  const [left, setLeft] = useState(20);

  const run = useCallback((sd: string, df: DiffId) => {
    const e = eng.current;
    if (!e) return;
    const v = sd.trim() || freshSeed();
    setSeed(v);
    setDiff(df);
    setBusy(true);
    remember(v, df);
    // Let the loading state paint before the level generator takes the thread.
    requestAnimationFrame(() => setTimeout(() => {
      e.newRun(v, df);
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
  const T = ({ k, n, label, title }: { k: 'senses' | 'tracker' | 'labels' | 'hearing'; n: string; label: string; title: string }) => (
    <button className="btn" aria-pressed={s!.toggles[k]} onClick={() => e!.toggle(k)} title={title}><Icon n={n} /><span className="hidden 2xl:inline">{label}</span><span className="sr-only 2xl:hidden">{label}</span></button>
  );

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

      {s && e && !hangar && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-3 p-3 [&>*>*]:pointer-events-auto">
          <div className="flex min-h-0 flex-1 items-start justify-between gap-3">
            <div className="flex flex-col gap-3">
              <div className="panel flex items-center gap-3 px-3.5 py-2">
                <div>
                  <h1 className="font-cond text-[26px] leading-none font-bold">{s.level.name}</h1>
                  <p className="num mt-1 text-ash">{s.level.biome}{s.level.night ? ', night' : ''}, {clock(s.time)}</p>
                </div>
                <button className="btn ml-auto w-[34px] px-0 lg:hidden" aria-pressed={board} onClick={() => setBoard(!board)} aria-label="Standings"><Icon n="list" /></button>
              </div>
              {board && <Standings s={s} e={e} />}
              <ul className="panel hidden w-[272px] p-1.5 md:block" aria-label="Leviathans in this level">
                {s.level.levs.map((l) => (
                  <li key={l.id}>
                    <button className={cn('grid w-full grid-cols-[1fr_auto] gap-x-2 rounded-md px-2 py-1 text-left hover:bg-bone/10', s.lev?.id === l.id && 'bg-bone/15')} aria-pressed={s.lev?.id === l.id} onClick={() => e.select({ kind: 'lev', id: l.id })}>
                      <span className="truncate font-medium">{l.name}</span><span className="text-ash">{l.species}</span>
                      <span className={cn('col-span-2 text-[12px] leading-tight', l.hot ? 'text-alarm' : 'text-ash')}>{l.tactic}{l.out ? '' : ', underground'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex max-h-full min-h-0 flex-col items-end gap-3 [&>*]:pointer-events-auto">
              <div className={cn('hidden md:block', (s.lev || s.car) && 'max-lg:hidden')}><LevelMap s={s} e={e} /></div>
              {help ? <Help close={() => setHelp(false)} /> : <Inspector s={s} e={e} />}
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 [&>*]:pointer-events-auto">
            <ul className="!pointer-events-none flex flex-col items-center gap-1" aria-live="polite">
              {s.notes.filter((n) => s.time - n.t < 6).slice(-3).map((n) => (
                <li key={n.n} className="rounded-md bg-hull/80 px-2.5 py-1 text-[13px]"><span className="mr-2 inline-block h-2.5 w-1 rounded-sm align-[-1px]" style={{ background: '#' + n.color.toString(16).padStart(6, '0') }} />{n.text}{n.lvl !== s.view && <span className="text-ash"> in {n.level}</span>}</li>
              ))}
            </ul>
            {s.toggles.senses && (
              <ul className="panel flex flex-wrap justify-center gap-x-5 gap-y-1 px-3.5 py-1.5 text-[13px]">
                <li><i className="mr-2 inline-block h-3 w-3 rounded-sm align-[-1px]" style={{ background: 'linear-gradient(90deg,#ffb840 50%,#ff3a1c 50%)' }} />What each leviathan can see, red once it has spotted someone</li>
                <li><i className="mr-2 inline-block h-3 w-3 rounded-full border-2 border-dashed border-[#8fc4ff] align-[-1px]" />How far each car can be heard</li>
                <li><i className="mr-2 inline-block h-3 w-3 border border-alarm bg-alarm/40 align-[-1px]" />Where the pack thinks lost racers are</li>
              </ul>
            )}
            <div className="panel flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 p-1.5">
              <form className="flex items-center gap-1.5" onSubmit={(x) => (x.preventDefault(), run(seed, diff))}>
                <label className="sr-only" htmlFor="seed">Seed</label>
                <input id="seed" className="field w-[118px]" value={seed} onChange={(x) => setSeed(x.target.value)} spellCheck={false} autoComplete="off" maxLength={24} />
                <label className="sr-only" htmlFor="diff">Difficulty</label>
                <select id="diff" className="field w-[92px] pr-1" value={diff} onChange={(x) => run(seed, x.target.value as DiffId)}>
                  {Object.values(DIFFICULTY).map((d) => <option key={d.id} value={d.id} className="bg-hull">{d.name}</option>)}
                </select>
                <button type="button" className="btn btn-main" onClick={() => run(freshSeed(), diff)} title="Start a run with a random seed"><Icon n="dice" />New run</button>
              </form>
              <div className="flex items-center gap-0.5">
                <button className="btn" aria-pressed={s.paused} onClick={() => e.set({ paused: !s.paused })} title="Space" aria-label={s.paused ? 'Resume' : 'Pause'}><Icon n={s.paused ? 'play' : 'pause'} /><span className="hidden min-w-[52px] text-left sm:inline">{s.paused ? 'Resume' : 'Pause'}</span></button>
                {SPEEDS.map((v) => <button key={v} className="btn num px-2" aria-pressed={s.speed === v} onClick={() => e.set({ speed: v })}>{v === 0.25 ? '¼' : v === 0.5 ? '½' : v}×</button>)}
              </div>
              <div className="flex items-center gap-0.5">
                {CAMS.map(([m, l, n]) => <button key={m} className="btn" aria-pressed={s.mode === m} disabled={m === 'follow' && !s.sel} title={m === 'follow' && !s.sel ? 'Select a car or leviathan first' : undefined} aria-label={l} onClick={() => e.setMode(m)}><Icon n={n} /><span className="hidden sm:inline">{l}</span></button>)}
              </div>
              <div className="flex items-center gap-0.5">
                <button className="btn" onClick={() => e.inspect()} title="Freeze and move in on a leviathan's head (F)" aria-label="Inspect"><Icon n="jaw" /><span className="hidden sm:inline">Inspect</span></button>
                <button className="btn" onClick={() => e.setMode('hangar')} title="See every species up close (H)" aria-label="Hangar"><Icon n="hangar" /><span className="hidden sm:inline">Hangar</span></button>
              </div>
              <div className="flex items-center gap-0.5">
                <T k="senses" n="eye" label="Senses" title="Show vision, noise and search maps (V)" />
                <T k="tracker" n="sonar" label="Track" title="See leviathans through the ground (X)" />
                <T k="hearing" n="ear" label="Hearing" title="Let leviathans hunt by sound" />
                <T k="labels" n="tag" label="Labels" title="Names and pings (L)" />
                <button className="btn w-[34px] px-0" aria-pressed={help} onClick={() => setHelp(!help)} aria-label="Controls" title="Controls"><Icon n="help" /></button>
              </div>
            </div>
            <p className="num !pointer-events-none hidden text-[12px] sm:block text-bone/85 [text-shadow:0_1px_3px_#000]">
              Closest two bodies {s.stats.gapO > 90 ? 'over 90' : s.stats.gapO.toFixed(1)} m, closest coils {s.stats.gapS > 90 ? 'over 90' : s.stats.gapS.toFixed(1)} m. {Math.round(s.stats.fps)} fps, {(s.stats.tris / 1e6).toFixed(1)}M triangles, simulation {s.stats.sim.toFixed(1)} ms
            </p>
          </div>
        </div>
      )}

      {s && e && hangar && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 [&>*]:pointer-events-auto">
          <div className="panel scroll max-h-[60vh] w-[320px] max-w-full self-start overflow-y-auto p-4">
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
