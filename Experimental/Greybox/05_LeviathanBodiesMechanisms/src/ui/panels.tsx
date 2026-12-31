import { useState, type ReactNode } from 'react';
import type { Engine, Snapshot } from '../render/engine';
import { DIFFICULTY, type DiffId } from '../sim/brain';
import { cn } from '../utils/cn';
import { Icon } from './icons';

export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const STATE: Record<string, string> = { hide: 'Hiding', winch: 'Winching', dead: 'Wrecked', warp: 'Arriving', done: 'Left the level', out: 'Retired' };
const GOAL: Record<string, string> = { explore: 'Exploring', item: 'Collecting', portal: 'Heading for a portal', flee: 'Evading', hide: 'Taking cover' };
const SIZE: Record<string, string> = { normal: '', long: 'long ', titan: 'titan ' };

/** One side panel at a time; every panel shares this frame. */
export function Panel({ title, sub, close, children }: { title: string; sub?: string; close: () => void; children: ReactNode }) {
  return (
    <aside className="panel scroll max-h-full w-[300px] max-w-full overflow-y-auto p-4" aria-label={title}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-cond text-2xl leading-none font-bold">{title}</h2>
          {sub && <p className="mt-1 text-ash">{sub}</p>}
        </div>
        <button className="btn -mt-1.5 -mr-2 w-[34px] px-0" onClick={close} aria-label={`Close ${title}`}><Icon n="close" /></button>
      </div>
      {children}
    </aside>
  );
}

function Bar({ v, color = 'var(--color-bone)' }: { v: number; color?: string }) {
  return <div className="h-1 w-full overflow-hidden rounded-full bg-bone/15"><div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>;
}
const Row = ({ k, children }: { k: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4 py-[3px]"><dt className="text-ash">{k}</dt><dd className="num text-right">{children}</dd></div>
);
const Meter = ({ k, v, color }: { k: string; v: number; color?: string }) => (
  <div className="grid grid-cols-[124px_1fr] items-center gap-2 py-[3px]"><span className={color ? 'font-medium' : 'text-ash'}>{k}</span><Bar v={v} color={color ?? 'rgb(243 234 219 / .55)'} /></div>
);
const More = ({ label, children }: { label: string; children: ReactNode }) => (
  <details className="mt-2 border-t border-bone/10 pt-2"><summary className="cursor-pointer py-1 font-medium marker:text-ash">{label}</summary><div className="pt-1 pb-1">{children}</div></details>
);

export function Race({ s, e }: { s: Snapshot; e: Engine }) {
  const line = (rank: number, color: string, name: string, right: ReactNode) => (
    <><span className="num w-5 font-cond text-base font-semibold text-ash">{rank}</span><span className="h-4 w-1.5 rounded-sm" style={{ background: color }} /><span className="truncate font-medium">{name}</span><span className="num ml-auto truncate text-right text-ash">{right}</span></>
  );
  return (
    <ol className="-mx-2">
      {s.results.map((r) => <li key={'f' + r.rank} className="flex items-center gap-2.5 px-2 py-1">{line(r.rank, r.color, r.name, clock(r.time))}</li>)}
      {s.racers.slice(0, Math.max(3, 10 - s.results.length)).map((r) => (
        <li key={r.id}><button onClick={() => e.select({ kind: 'racer', id: r.id })} className="flex w-full items-center gap-2.5 rounded-md px-2 py-1 text-left hover:bg-bone/10">{line(r.rank, r.color, r.name, r.level)}</button></li>
      ))}
    </ol>
  );
}

/** The run as a graph, then the pack in the level on screen. */
export function Levels({ s, e }: { s: Snapshot; e: Engine }) {
  const cols = s.map.layers.length + 1, W = 268, H = 200, X = (k: number) => 20 + (k * (W - 40)) / (cols - 1), at = new Map<number, [number, number]>();
  s.map.layers.forEach((l, k) => l.forEach((id, i) => at.set(id, [X(k), H / 2 + (i - (l.length - 1) / 2) * 58])));
  at.set(-1, [X(cols - 1), H / 2]);
  const seen = new Set<string>();
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="group" aria-label="Level map">
        {s.map.nodes.flatMap((n) => n.exits.map((x) => {
          const a = at.get(n.id)!, b = at.get(x.to)!, k = n.id + '>' + x.to;
          if (seen.has(k) || x.kind === 'return') return null;
          seen.add(k);
          return <path key={k} d={`M${a[0]} ${a[1]} Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + (x.kind === 'shortcut' ? -34 : 0)} ${b[0]} ${b[1]}`} fill="none" stroke="currentColor" className="text-bone/35" strokeWidth={1.6} strokeDasharray={x.kind === 'shortcut' ? '6 4' : undefined} />;
        }))}
        <g><circle cx={at.get(-1)![0]} cy={at.get(-1)![1]} r={11} className="fill-bone" /><path d={`M${at.get(-1)![0] - 3.5} ${at.get(-1)![1] + 5}v-10h7l-2 2.6 2 2.6h-7`} fill="none" stroke="#17120e" strokeWidth={1.8} strokeLinejoin="round" /></g>
        {s.map.nodes.map((n) => {
          const [x, y] = at.get(n.id)!, on = n.id === s.view;
          return (
            <g key={n.id} role="button" tabIndex={0} aria-pressed={on} aria-label={`Watch ${n.name}: ${n.racers} racers, ${n.levs} ${n.species}`} className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-ember [&:hover>circle]:stroke-bone"
              onClick={() => e.show(n.id)} onKeyDown={(k) => (k.key === 'Enter' || k.key === ' ') && (k.preventDefault(), k.stopPropagation(), e.show(n.id))}>
              <title>{`${n.name}: ${n.racers} racers, ${n.levs} ${n.species}`}</title>
              <circle cx={x} cy={y} r={on ? 17 : 14} fill={n.color} stroke={on ? '#f3eadb' : '#17120e'} strokeWidth={on ? 3 : 2} />
              <text x={x} y={y + 5} textAnchor="middle" className="num fill-hull font-cond text-[15px] font-bold">{n.racers}</text>
            </g>
          );
        })}
      </svg>
      <p className="mb-3 text-[13px] text-ash">Numbers are cars in each level. Pick one to watch.</p>
      <h3 className="mb-1 font-cond text-[17px] font-semibold">{s.level.species} pack in {s.level.name}</h3>
      <ul className="-mx-2">
        {s.level.levs.map((l) => (
          <li key={l.id}><button className="flex w-full items-baseline gap-2 rounded-md px-2 py-1 text-left hover:bg-bone/10" onClick={() => e.select({ kind: 'lev', id: l.id })}>
            <span className="font-medium">{l.name}</span><span className="num text-ash">{l.length} m</span><span className={cn('ml-auto text-right', l.hot ? 'text-alarm' : 'text-ash')}>{l.tactic}</span>
          </button></li>
        ))}
      </ul>
    </>
  );
}

export function RunSetup({ s, start }: { s: Snapshot; start: (seed: string, diff: DiffId, per: number) => void }) {
  const [seed, setSeed] = useState(s.seed), [diff, setDiff] = useState<DiffId>(s.diff), [per, setPer] = useState(s.perLevel);
  return (
    <form className="grid gap-3" onSubmit={(x) => (x.preventDefault(), start(seed, diff, per))}>
      <label className="grid gap-1"><span className="text-ash">Seed (leave empty for a random one)</span><input className="field" value={seed} onChange={(x) => setSeed(x.target.value)} spellCheck={false} autoComplete="off" maxLength={24} /></label>
      <label className="grid gap-1"><span className="text-ash">Difficulty</span>
        <select className="field" value={diff} onChange={(x) => setDiff(x.target.value as DiffId)}>{Object.values(DIFFICULTY).map((d) => <option key={d.id} value={d.id} className="bg-hull">{d.name}</option>)}</select></label>
      <label className="grid gap-1"><span className="text-ash">Cars per level</span>
        <select className="field" value={per} onChange={(x) => setPer(+x.target.value)}>{[8, 14, 20, 30].map((n) => <option key={n} value={n} className="bg-hull">{n}</option>)}</select></label>
      <button className="btn btn-main">Start</button>
    </form>
  );
}

const TOGGLES = [
  ['senses', 'Show senses', 'V', 'Cones are what each leviathan sees, red once it has spotted someone. Red squares are where the pack is searching. Follow a car to see how far it can be heard.'],
  ['tracker', 'See through ground', 'X', ''],
  ['labels', 'Names', 'L', ''],
  ['hearing', 'Leviathans can hear', '', ''],
] as const;
const KEYS = [['W A S D', 'Fly'], ['Q E', 'Down, up'], ['Shift', 'Faster'], ['Drag, wheel', 'Look, zoom'], ['Click', 'Follow a car or leviathan'], ['Space', 'Pause'], ['F', 'Inspect a head'], ['C', 'Director camera'], ['H', 'Hangar'], ['U', 'Hide the interface']];
export function View({ s, e }: { s: Snapshot; e: Engine }) {
  const g = s.stats, m = (v: number) => (v > 90 ? 'over 90 m' : `${v.toFixed(1)} m`);
  return (
    <>
      {TOGGLES.map(([k, l, key, note]) => (
        <div key={k}>
          <button role="switch" aria-checked={s.toggles[k]} onClick={() => e.toggle(k)} className="-mx-2 flex w-[calc(100%+16px)] items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-bone/10">
            <span className="font-medium">{l}</span>{key && <span className="font-cond text-ash">{key}</span>}
            <span className={cn('ml-auto flex h-5 w-9 items-center rounded-full p-0.5', s.toggles[k] ? 'justify-end bg-ember' : 'bg-bone/25')}><i className="block h-4 w-4 rounded-full bg-bone" /></span>
          </button>
          {note && s.toggles[k] && <p className="mb-1.5 text-[13px] text-ash">{note}</p>}
        </div>
      ))}
      <More label="Controls"><dl>{KEYS.map(([k, v]) => <div key={k} className="grid grid-cols-[92px_1fr] py-0.5"><dt className="font-cond text-[15px] font-semibold text-ember">{k}</dt><dd>{v}</dd></div>)}</dl></More>
      <More label="Measurements">
        <dl><Row k="Closest two bodies">{m(g.gapO)}</Row><Row k="Closest coils">{m(g.gapS)}</Row><Row k="Frame rate">{Math.round(g.fps)} fps</Row><Row k="Triangles">{(g.tris / 1e6).toFixed(1)}M</Row><Row k="Simulation">{g.sim.toFixed(1)} ms</Row></dl>
      </More>
    </>
  );
}

const SRC: Record<string, string> = { sight: 'seen', sound: 'heard', tremor: 'felt', pack: 'reported', echo: 'echoed' };
export function Inspector({ s, close }: { s: Snapshot; close: () => void }) {
  const { lev: L, car: c } = s;
  if (L)
    return (
      <Panel title={L.name} sub={`${L.length} m ${SIZE[L.size]}${L.species.toLowerCase()}`} close={close}>
        <p><strong className="font-semibold">{L.tactic}{L.target ? ` ${L.target}` : ''}.</strong> <span className="text-ash">{L.why}.</span></p>
        <h3 className="mt-3 mb-1 font-cond text-[17px] font-semibold">Remembers</h3>
        {!L.memory.length && <p className="text-ash">Nobody yet</p>}
        {L.memory.slice(0, 3).map((m, i) => <Row key={m.name + i} k={m.name}>{m.sight ? <span className="text-alarm">in view</span> : `${SRC[m.src]} ${m.age.toFixed(0)} s ago`}</Row>)}
        <More label="Abilities"><ul className="space-y-1">{L.abilities.map((a) => <li key={a.id}><span className="font-medium">{a.name}.</span> <span className="text-ash">{a.what}.</span></li>)}</ul></More>
        <More label="Senses"><dl><Row k="Sight">{L.senses.sight ? `${L.senses.sight} m, ${L.senses.fov}° wide` : 'blind while buried'}</Row><Row k="Hearing">{L.senses.hearing > 0 ? `${Math.round(L.senses.hearing * 100)}%` : 'off'}</Row><Row k="Ground tremor">{L.senses.tremor > 0 ? `${Math.round(L.senses.tremor * 100)}%` : 'only when buried'}</Row></dl></More>
        <More label="Decision">{L.scores.map((o) => <Meter key={o.k} k={o.k} v={o.v / 1.5} color={o.on ? 'var(--color-ember)' : undefined} />)}</More>
        <More label="Learned this run">{s.learn.map((o) => <Meter key={o.k} k={o.k} v={o.v} />)}</More>
      </Panel>
    );
  if (!c) return null;
  return (
    <Panel title={c.name} sub={c.caged ? 'Trapped in a ring' : (STATE[c.state] ?? GOAL[c.goal ?? ''] ?? 'Driving')} close={close}>
      <dl>
        <Row k="Hull"><span className={c.hull < 45 ? 'text-alarm' : ''}>{Math.max(0, Math.round(c.hull))}%</span></Row>
        <Row k="Cores">{c.cores}</Row>
        <Row k="Tyres">{c.tyre}, {Math.round(c.grip * 100)}% grip</Row>
        <Row k="Speed">{Math.round(Math.abs(c.speed) * 3.6)} km/h</Row>
      </dl>
      <h3 className="mt-3 mb-1 font-cond text-[17px] font-semibold">Modules</h3>
      {!c.mods.length && <p className="text-ash">None fitted</p>}
      <dl>{c.mods.map((m) => <Row key={m.id} k={m.name}><span title={m.use}>{m.on ? 'active' : m.left > 0 ? `${m.left.toFixed(0)} s` : 'ready'}</span></Row>)}</dl>
      <More label="What gives it away"><Meter k="Visibility" v={c.expo} /><Meter k="Noise" v={c.noise / 110} /><Meter k="Danger" v={c.danger} color="var(--color-alarm)" /></More>
      <More label="Driver"><dl><Row k="Skill estimate">{Math.round(c.rating * 100)}%</Row><Row k="Portals found">{c.known}</Row><Row k="Escapes">{c.escapes}</Row><Row k="Wrecks">{c.deaths}</Row></dl></More>
    </Panel>
  );
}

export function Results({ s, next, left }: { s: Snapshot; next: () => void; left: number }) {
  return (
    <div className="panel w-[min(92vw,400px)] p-5" role="dialog" aria-label="Run results">
      <h2 className="font-cond text-3xl font-bold">{s.results.length ? `${s.results[0].name} wins` : 'Nobody made it out'}</h2>
      <ol className="mt-3">
        {s.results.map((r) => <li key={r.rank} className="flex items-center gap-3 border-t border-bone/10 py-1.5"><span className="num w-5 font-cond text-lg font-semibold text-ash">{r.rank}</span><span className="h-5 w-1.5 rounded-sm" style={{ background: r.color }} /><span className="font-medium">{r.name}</span><span className="num ml-auto text-ash">{clock(r.time)}</span></li>)}
      </ol>
      <button className="btn btn-main mt-4 w-full" onClick={next}>Run the next seed{left > 0 ? ` (${left})` : ''}</button>
    </div>
  );
}
