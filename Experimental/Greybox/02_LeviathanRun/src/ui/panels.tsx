import type { ReactNode } from 'react';
import type { Engine, Snapshot } from '../render/engine';
import { cn } from '../utils/cn';
import { Icon } from './icons';

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const STATE: Record<string, string> = { hide: 'Hiding', winch: 'Winching', dead: 'Wrecked', warp: 'Arriving', out: 'Retired' };
const GOAL: Record<string, string> = { explore: 'Exploring', item: 'Collecting', portal: 'To portal', flee: 'Evading', hide: 'Taking cover' };
const doing = (r: { state: string; goal?: string | null; finish?: number }) => (r.state === 'done' ? `Finished ${clock(r.finish ?? 0)}` : (STATE[r.state] ?? GOAL[r.goal ?? ''] ?? 'Driving'));

function Bar({ v, color = 'var(--color-bone)', h = 4 }: { v: number; color?: string; h?: number }) {
  return (
    <div className="w-full overflow-hidden rounded-full bg-bone/15" style={{ height: h }}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} />
    </div>
  );
}

/** The run as a graph. Every level shown is live; click one to watch it. */
export function LevelMap({ s, e }: { s: Snapshot; e: Engine }) {
  const cols = s.map.layers.length + 1, W = 92 * cols, H = 158, X = (k: number) => 46 + k * 92, at = new Map<number, [number, number]>();
  s.map.layers.forEach((l, k) => l.forEach((id, i) => at.set(id, [X(k), H / 2 - 8 + (i - (l.length - 1) / 2) * 50])));
  at.set(-1, [X(cols - 1), H / 2 - 8]);
  const seen = new Set<string>();
  return (
    <div className="panel px-2 pt-1.5 pb-1">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="group" aria-label="Level map">
        {s.map.nodes.flatMap((n) =>
          n.exits.map((x) => {
            const a = at.get(n.id)!, b = at.get(x.to)!, k = n.id + '>' + x.to;
            if (seen.has(k)) return null;
            seen.add(k);
            const back = x.kind === 'return', bend = back ? 26 : x.kind === 'shortcut' ? -30 : 0;
            return <path key={k} d={`M${a[0]} ${a[1]} Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + bend} ${b[0]} ${b[1]}`} fill="none" stroke="currentColor" className={back ? 'text-bone/20' : 'text-bone/45'} strokeWidth={x.kind === 'shortcut' ? 2.4 : 1.6} strokeDasharray={back ? '2 5' : x.kind === 'shortcut' ? '7 4' : undefined} />;
          }),
        )}
        <g>
          <circle cx={at.get(-1)![0]} cy={at.get(-1)![1]} r={12} className="fill-bone" />
          <path d={`M${at.get(-1)![0] - 4} ${at.get(-1)![1] + 5}v-10h8l-2.4 2.6 2.4 2.6h-8`} fill="none" stroke="#17120e" strokeWidth={1.8} strokeLinejoin="round" />
          <text x={at.get(-1)![0]} y={at.get(-1)![1] + 27} textAnchor="middle" className="fill-ash font-cond text-[13px] font-medium">Finish</text>
        </g>
        {s.map.nodes.map((n) => {
          const [x, y] = at.get(n.id)!, on = n.id === s.view;
          return (
            <g key={n.id} role="button" tabIndex={0} aria-label={`Watch ${n.name}, ${n.racers.length} racers, ${n.levs} leviathans`} aria-pressed={on} className="cursor-pointer outline-none [&:focus-visible>circle:nth-of-type(2)]:stroke-ember [&:hover>circle:nth-of-type(2)]:stroke-bone"
              onClick={() => e.show(n.id)} onKeyDown={(k) => (k.key === 'Enter' || k.key === ' ') && (k.preventDefault(), k.stopPropagation(), e.show(n.id))}>
              <circle cx={x} cy={y} r={24} fill="transparent" />
              <circle cx={x} cy={y} r={on ? 15 : 12} fill={n.color} stroke={on ? '#f3eadb' : '#17120e'} strokeWidth={on ? 3 : 2} />
              {n.night && <path d={`M${x + 3} ${y - 6}a6 6 0 1 0 3 9 7 7 0 0 1-3-9z`} fill="#17120e" />}
              {n.racers.map((c, i) => <circle key={i} cx={x - 20 + (i % 2) * -8} cy={y - 8 + Math.floor(i / 2) * 8} r={3.2} fill={'#' + c.toString(16).padStart(6, '0')} stroke="#17120e" strokeWidth={1} />)}
              <text x={x} y={y + 28} textAnchor="middle" className={cn('font-cond text-[13px] font-medium', on ? 'fill-bone' : 'fill-ash')}>{n.name.length > 15 ? n.name.slice(0, 14) + '…' : n.name}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function Standings({ s, e }: { s: Snapshot; e: Engine }) {
  return (
    <ol className="panel w-[272px] p-1.5" aria-label="Standings">
      {s.racers.map((r) => {
        const on = s.sel?.kind === 'racer' && s.sel.id === r.id;
        return (
          <li key={r.id}>
            <button onClick={() => e.select({ kind: 'racer', id: r.id })} aria-pressed={on} disabled={r.state === 'done'} className={cn('grid w-full grid-cols-[16px_8px_1fr_auto] items-center gap-x-2.5 rounded-md px-2 py-[5px] text-left transition-colors hover:bg-bone/10 disabled:cursor-default disabled:hover:bg-transparent', on && 'bg-bone/15')}>
              <span className="num font-cond text-base font-semibold text-ash">{r.rank}</span>
              <span className="h-6 w-1.5 rounded-sm" style={{ background: r.color }} />
              <span className="min-w-0">
                <span className="block truncate leading-tight font-medium">{r.name}</span>
                <span className={cn('block truncate text-[12px] leading-tight', r.state === 'dead' || (r.goal === 'flee' && r.state !== 'done' && r.state !== 'out') ? 'text-alarm' : 'text-ash')}>{doing(r)}{r.state !== 'done' && `, ${r.level}`}</span>
              </span>
              <span className="flex w-[52px] flex-col items-end gap-1.5">
                <span className="num flex items-center gap-1 text-[12px] text-bone" title={`${r.cores} energy cores`}>
                  <i className="block h-2 w-2 rotate-45 bg-ember" />{r.cores}
                </span>
                <Bar v={r.hull / 100} h={3} color={r.hull < 45 ? 'var(--color-alarm)' : 'var(--color-bone)'} />
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

const Row = ({ k, children }: { k: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4 py-[3px]">
    <dt className="text-ash">{k}</dt>
    <dd className="num text-right">{children}</dd>
  </div>
);
const Head = ({ children }: { children: ReactNode }) => <h3 className="mt-3.5 mb-1.5 font-cond text-[15px] font-semibold text-bone">{children}</h3>;
const SRC: Record<string, string> = { sight: 'seen', sound: 'heard', tremor: 'felt through the ground', pack: 'told by the pack', echo: 'echolocated' };

export function Inspector({ s, e }: { s: Snapshot; e: Engine }) {
  const { lev: L, car: c } = s;
  if (!L && !c) return null;
  return (
    <aside className="panel scroll flex max-h-full w-[312px] flex-col overflow-y-auto p-3.5" aria-label="Inspector">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-cond text-2xl leading-none font-bold">{L ? L.name : c!.name}</h2>
          <p className="mt-1 text-ash">{L ? `${L.species}, ${L.length} m, ${L.livery.toLowerCase()}` : doing(c!)}</p>
        </div>
        <button className="btn -mt-1 -mr-1.5 w-[34px] px-0" onClick={() => (e.select(null), e.setMode('director'))} aria-label="Close inspector"><Icon n="close" /></button>
      </div>
      {L && (
        <>
          <p className="mt-2.5 border-l-2 border-ember pl-2.5"><strong className="font-semibold">{L.tactic}{L.target ? ` ${L.target}` : ''}.</strong> {L.why}.</p>
          <Head>Senses</Head>
          <dl>
            <Row k="Sight">{L.senses.sight ? `${L.senses.sight} m, ${L.senses.fov}° wide` : 'Blind while buried'}</Row>
            <Row k="Hearing">{L.senses.hearing > 0 ? `${Math.round(L.senses.hearing * 100)}%` : 'Off'}</Row>
            <Row k="Ground tremor">{L.senses.tremor > 0 ? `${Math.round(L.senses.tremor * 100)}%` : 'Only when buried'}</Row>
          </dl>
          <Head>What it remembers</Head>
          {L.memory.length === 0 && <p className="text-ash">No racers detected.</p>}
          {L.memory.map((m) => (
            <div key={m.name} className="mb-1.5">
              <div className="flex justify-between gap-2"><span>{m.name}</span><span className="num text-ash">{m.sight ? 'in view' : `${SRC[m.src]}, ${m.age.toFixed(0)} s ago`}</span></div>
              <Bar v={m.conf} color={m.sight ? 'var(--color-alarm)' : m.color} />
            </div>
          ))}
          <Head>Options being weighed</Head>
          {L.scores.map((o) => (
            <div key={o.k} className="grid grid-cols-[128px_1fr] items-center gap-2 py-[2.5px]">
              <span className={o.on ? 'font-semibold' : 'text-ash'}>{o.k}</span>
              <Bar v={o.v / 1.5} color={o.on ? 'var(--color-ember)' : 'rgb(243 234 219 / .55)'} />
            </div>
          ))}
          <Head>Success rate learned this run</Head>
          {s.learn.map((o) => (
            <div key={o.k} className="grid grid-cols-[128px_1fr] items-center gap-2 py-[2.5px]"><span className="text-ash">{o.k}</span><Bar v={o.v} color="var(--color-sonar)" /></div>
          ))}
          <Head>Build</Head>
          <p className="text-ash">{L.mouth}. {L.body}.</p>
          <ul className="mt-2 space-y-1">{L.abilities.map((a) => <li key={a.id}><span className="font-medium">{a.name}.</span> <span className="text-ash">{a.what}.</span></li>)}</ul>
        </>
      )}
      {c && (
        <>
          <Head>Car</Head>
          <dl>
            <Row k="Hull"><span className={c.hull < 45 ? 'text-alarm' : ''}>{Math.round(c.hull)}%</span></Row>
            <Row k="Energy cores">{c.cores}</Row>
            <Row k="Tyres">{c.tyre}, {Math.round(c.grip * 100)}% grip</Row>
            {c.spare && <Row k="Spare set">{c.spare}</Row>}
            <Row k="Speed">{Math.round(Math.abs(c.speed) * 3.6)} km/h</Row>
            <Row k="Sonar">{c.sonar > 0 ? `ready in ${c.sonar.toFixed(0)} s` : 'ready'}</Row>
          </dl>
          <Head>Modules</Head>
          {c.mods.length === 0 && <p className="text-ash">None fitted.</p>}
          {c.mods.map((m) => (
            <div key={m.id} className="mb-2">
              <div className="flex justify-between"><span className="font-medium">{m.name}</span><span className="num text-ash">{m.on ? <span className="text-ember">active</span> : m.left > 0 ? `${m.left.toFixed(0)} s` : 'ready'}</span></div>
              <p className="text-[13px] leading-snug text-ash">{m.use}</p>
            </div>
          ))}
          <Head>What gives it away</Head>
          <div className="grid grid-cols-[96px_1fr] items-center gap-x-2 gap-y-2">
            <span className="text-ash">Visibility</span><Bar v={c.expo} color={c.expo < 0.2 ? 'var(--color-sonar)' : 'var(--color-bone)'} />
            <span className="text-ash">Noise</span><Bar v={c.noise / 110} color={c.noise < 12 ? 'var(--color-sonar)' : 'var(--color-bone)'} />
            <span className="text-ash">Danger</span><Bar v={c.danger} color="var(--color-alarm)" />
          </div>
          <Head>Driver</Head>
          <dl>
            <Row k="Skill estimate">{Math.round(c.rating * 100)}%</Row>
            <Row k="Portals found">{c.known}</Row>
            <Row k="Escapes, wrecks">{c.escapes}, {c.deaths}</Row>
          </dl>
        </>
      )}
    </aside>
  );
}

const KEYS: [string, string][] = [
  ['W A S D', 'Fly'], ['Q E', 'Down, up'], ['Shift', 'Fly faster'], ['Drag', 'Look or orbit'], ['Wheel', 'Zoom'], ['Click', 'Select a car or leviathan'], ['Space', 'Pause'], ['F', 'Freeze and inspect a head'],
  ['C', 'Director camera'], ['V', 'Show senses'], ['X', 'Track through ground'], ['L', 'Labels'], ['H', 'Hangar'],
];
export function Help({ close }: { close: () => void }) {
  return (
    <div className="panel w-[300px] p-3.5" role="dialog" aria-label="Controls">
      <div className="mb-2 flex items-center justify-between"><h2 className="font-cond text-xl font-bold">Controls</h2><button className="btn -mr-1.5 w-[34px] px-0" onClick={close} aria-label="Close controls"><Icon n="close" /></button></div>
      <dl>{KEYS.map(([k, v]) => <div key={k} className="grid grid-cols-[84px_1fr] py-1"><dt className="font-cond text-[15px] font-semibold text-ember">{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="mt-2 text-ash">In free flight you can pass through any portal to reach the level behind it.</p>
    </div>
  );
}

export function Results({ s, next, left }: { s: Snapshot; next: () => void; left: number }) {
  return (
    <div className="panel w-[min(92vw,440px)] p-5" role="dialog" aria-label="Run results">
      <h2 className="font-cond text-3xl font-bold">{s.racers[0].state === 'done' ? `${s.racers[0].name} wins` : 'Nobody made it out'}</h2>
      <ol className="mt-3 divide-y divide-bone/10">
        {s.racers.map((r) => (
          <li key={r.id} className="grid grid-cols-[22px_8px_1fr_auto] items-center gap-3 py-1.5">
            <span className="num font-cond text-lg font-semibold text-ash">{r.rank}</span><span className="h-5 w-1.5 rounded-sm" style={{ background: r.color }} /><span className="font-medium">{r.name}</span>
            <span className="num text-ash">{r.state === 'done' ? clock(r.finish) : `out in ${r.level}`}</span>
          </li>
        ))}
      </ol>
      <button className="btn btn-main mt-4 w-full" onClick={next}>Run the next seed{left > 0 ? ` (${left})` : ''}</button>
    </div>
  );
}
export { clock };
