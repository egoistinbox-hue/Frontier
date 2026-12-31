import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Engine } from '../game/engine';
import { chooseTier, savedTier } from '../game/engine';
import type { Game, Result } from '../game/game';
import { TIERS, type Tier } from '../game/shared';
import { LAB_ACTIONS, LAB_MODES, LAB_VIEWS, type LabMode } from '../lab/lab';
import { cn } from '../utils/cn';
import { clock, useTick } from './HudView';

const RUNS = [
  { act: 0, name: 'Full run', note: '3.3 km. Alongside, through, against, and away.' },
  { act: 1, name: 'With the herd', note: 'Drop in at the back. Thread your way to the front.' },
  { act: 2, name: 'Against the herd', note: 'Rust Gorge, head-on. Pick your gaps early.' },
  { act: 3, name: 'Outrun the alpha', note: 'The last kilometre, with him behind you.' },
];
const KEYS: [string, string][] = [['W A S D', 'Drive and steer'], ['Space', 'Handbrake'], ['Shift', 'Boost'], ['H', 'Horn. Parts the herd, angers bulls'], ['C', 'Change camera'], ['Q', 'Look back'], ['R', 'Reset truck'], ['P', 'Pause']];
const Plain = ({ children, onClick, on }: { children: ReactNode; onClick: () => void; on?: boolean }) => <button type="button" onClick={onClick} aria-pressed={on} className={cn('px-3 py-2 text-lg font-semibold underline-offset-8 transition-colors hover:text-amber focus-visible:outline-2 focus-visible:outline-amber', on ? 'text-amber' : 'text-parch/85')}>{children}</button>;

export function Menu({ onStart, onLab, muted, onMute }: { onStart: (act: number) => void; onLab: () => void; muted: boolean; onMute: () => void }) {
  const [pick, setPick] = useState(0), [keys, setKeys] = useState(false), tier = savedTier();
  return (
    <div className="menu-shade absolute inset-0 flex flex-col justify-between overflow-y-auto p-6 font-display text-parch sm:px-10 sm:py-[4.5vh] lg:px-14">
      <div className="text-lg font-semibold text-parch/75 [@media(max-height:470px)]:hidden">Frontier</div>
      <div className="grid items-end gap-8 pt-[2vh] lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div>
          <h1 className="font-stencil text-[clamp(3.6rem,min(14vw,24vh),13rem)] leading-[.82] drop-shadow-[0_10px_40px_rgba(0,0,0,.45)]">STAMPEDE</h1>
          <p className="mt-[2.2vh] max-w-xl text-lg [@media(max-height:470px)]:hidden font-medium leading-snug text-parch/90 sm:text-[clamp(1.1rem,2.9vh,1.6rem)]">Dry lightning has set the plains running. Race three rivals through the middle of it, and keep your doors away from the horns.</p>
          {keys ? <dl className="mt-[2.8vh] grid max-w-2xl grid-cols-[6rem_1fr] gap-x-4 border-y border-parch/20 py-[1.4vh] text-[clamp(1rem,2.5vh,1.25rem)] leading-snug sm:grid-cols-[6rem_1fr_4rem_1fr]">{KEYS.map(([k, v]) => <div key={k} className="contents"><dt className="py-[.5vh] font-black text-amber">{k}</dt><dd className="py-[.5vh] font-medium text-parch/90">{v}</dd></div>)}</dl> : <div className="mt-[2.8vh] max-w-2xl divide-y divide-parch/20 border-y border-parch/20" role="radiogroup" aria-label="Choose a run">
            {RUNS.map((r) => <button key={r.act} type="button" role="radio" aria-checked={pick === r.act} onClick={() => setPick(r.act)} onDoubleClick={() => onStart(r.act)} className={cn('flex w-full flex-wrap items-baseline gap-x-5 px-3 py-[clamp(.2rem,1vh,.7rem)] text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber', pick === r.act ? 'bg-amber text-ink' : 'hover:bg-parch/10')}><span className="w-52 text-2xl font-black">{r.name}</span><span className={cn('text-lg font-medium', pick === r.act ? 'text-ink/80' : 'text-parch/70')}>{r.note}</span></button>)}
          </div>}
          <div className="mt-[2.6vh] flex flex-wrap items-center gap-x-3 gap-y-2"><button type="button" onClick={() => onStart(pick)} className="mr-3 bg-ember px-10 py-3 text-3xl font-black text-white transition-transform hover:scale-[1.03] focus-visible:outline-4 focus-visible:outline-parch active:scale-95">Ride</button><Plain onClick={onLab}>Motion lab</Plain><Plain onClick={() => setKeys(!keys)} on={keys}>Controls</Plain><Plain onClick={onMute}>{muted ? 'Sound off' : 'Sound on'}</Plain></div>
        </div>
        <div className="space-y-6">
          <label className="flex items-center justify-between gap-4 text-lg font-semibold text-parch/75">Graphics<select value={tier ?? 'auto'} onChange={(e) => chooseTier(e.target.value === 'auto' ? null : (e.target.value as Tier))} className="border border-parch/30 bg-ink/80 px-3 py-1.5 text-parch focus-visible:outline-2 focus-visible:outline-amber"><option value="auto">Automatic</option>{(Object.keys(TIERS) as Tier[]).map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}, {TIERS[t].herd} bison</option>)}</select></label>
        </div>
      </div>
    </div>
  );
}

export function Pause({ onResume, onRestart, onQuit, muted, onMute }: { onResume: () => void; onRestart: () => void; onQuit: () => void; muted: boolean; onMute: () => void }) {
  return <div className="absolute inset-0 grid place-items-center bg-ink/70 font-display text-parch backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Paused"><div className="w-80 text-center"><div className="font-stencil text-6xl">PAUSED</div><div className="mt-8 grid gap-2"><button type="button" autoFocus onClick={onResume} className="bg-ember py-3 text-2xl font-black text-white focus-visible:outline-4 focus-visible:outline-parch">Resume</button><Plain onClick={onRestart}>Restart run</Plain><Plain onClick={onMute}>{muted ? 'Sound off' : 'Sound on'}</Plain><Plain onClick={onQuit}>Quit to menu</Plain></div></div></div>;
}

export function Results({ r, onAgain, onMenu }: { r: Result; onAgain: () => void; onMenu: () => void }) {
  const rows: [string, string][] = [['Time', clock(r.time)], ['Close passes', String(r.near)], ['Charges dodged', String(r.dodges)], ['Times hooked', String(r.hits)], ['Beacons', `${r.gates} of ${r.gateTotal}`], ['Structures lost', String(r.smashed)], ['Longest chain', String(r.combo)], ['Top speed', `${Math.round(r.top)} km/h`]];
  return (
    <div className="absolute inset-0 flex items-center bg-gradient-to-r from-ink/90 via-ink/60 to-transparent font-display text-parch" role="dialog" aria-label="Results"><div className="w-full max-w-xl p-6 sm:p-14">
      <div className="text-2xl font-semibold text-amber">{['You took the portal first', 'Second through the arch', 'Third through the arch', 'Last one out'][r.place - 1]}</div>
      <div className="mt-2 flex items-end gap-6"><span className="font-stencil text-[9rem] leading-[.8] sm:text-[12rem]">{r.grade}</span><span className="pb-2"><span className="block text-6xl font-black tabular-nums leading-none">{r.score.toLocaleString()}</span><span className="text-lg font-semibold text-parch/70">{r.best ? 'New personal best' : 'points'}</span></span></div>
      <dl className="mt-8 grid grid-cols-2 gap-x-10 gap-y-1.5 text-xl">{rows.map(([k, v]) => <div key={k} className="flex justify-between border-b border-parch/15 py-1"><dt className="font-medium text-parch/70">{k}</dt><dd className="font-black tabular-nums">{v}</dd></div>)}</dl>
      <div className="mt-8 flex gap-3"><button type="button" autoFocus onClick={onAgain} className="bg-ember px-9 py-3 text-2xl font-black text-white focus-visible:outline-4 focus-visible:outline-parch">Ride again</button><Plain onClick={onMenu}>Menu</Plain></div>
    </div></div>
  );
}

const Chip = ({ children, onClick, on }: { children: ReactNode; onClick: () => void; on?: boolean }) => <button type="button" onClick={onClick} aria-pressed={on} className={cn('px-3 py-1.5 text-lg font-bold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-amber', on ? 'bg-amber text-ink' : 'bg-parch/10 hover:bg-parch/20')}>{children}</button>;
export function LabPanel({ engine, onExit }: { engine: Engine; onExit: () => void }) {
  useTick(60); const lab = engine.lab, panel = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = panel.current; if (!el || !lab) return; const fit = () => { lab.setInset(el.offsetHeight / innerHeight); lab.look(lab.view); }; const o = new ResizeObserver(fit); o.observe(el); addEventListener('resize', fit); return () => { o.disconnect(); removeEventListener('resize', fit); }; }, [lab]);
  if (!lab) return null; const i = lab.info;
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between font-display text-parch">
      <div className="flex items-start justify-between gap-4 bg-gradient-to-b from-ink/70 to-transparent p-5 pb-14 sm:p-8 sm:pb-16"><div><div className="font-stencil text-4xl sm:text-5xl">{lab.bison.legacy ? 'ORIGINAL MOTION' : 'MOTION LAB'}</div><div className="mt-1 text-xl font-semibold text-parch/85">{i.name}</div></div>
        <dl className="hidden grid-cols-4 gap-x-8 text-right sm:grid">{[['Speed', `${i.speed.toFixed(1)} m/s`], ['Strides', `${Math.round(i.cadence)} /min`], ['Stride', `${i.stride.toFixed(1)} m`], ['Contact', `${Math.round(i.duty * 100)}%`]].map(([k, v]) => <div key={k}><dt className="text-base font-medium text-parch/65">{k}</dt><dd className="text-2xl font-black tabular-nums">{v}</dd></div>)}</dl>
        <button type="button" onClick={onExit} className="pointer-events-auto text-xl font-bold hover:text-amber focus-visible:outline-2 focus-visible:outline-amber">Back</button></div>
      <div ref={panel} className="pointer-events-auto space-y-2.5 bg-ink/85 p-3 sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center gap-2">{LAB_MODES.map((m) => <Chip key={m} on={lab.mode === m} onClick={() => lab.setMode(m as LabMode)}>{m}</Chip>)}<span className="mx-2 h-7 w-px bg-parch/25" />{LAB_ACTIONS.map((a) => <Chip key={a} onClick={() => lab.act(a)}>{a}</Chip>)}<span className="mx-2 h-7 w-px bg-parch/25" /><Chip on={lab.rig} onClick={() => { lab.rig = !lab.rig; }}>Skeleton</Chip><Chip on={lab.bison.legacy} onClick={() => lab.setLegacy(!lab.bison.legacy)}>Compare old motion</Chip></div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-lg font-semibold">
          <label className="flex items-center gap-3">Speed<input type="range" min={0} max={18} step={0.1} value={lab.speed} disabled={lab.bison.legacy} onChange={(e) => { lab.speed = Number(e.target.value); }} className="w-44 accent-amber" /></label><label className="flex items-center gap-3">Turn<input type="range" min={-1} max={1} step={0.05} value={-lab.turn} onChange={(e) => { lab.turn = -Number(e.target.value); }} className="w-28 accent-amber" /></label>
          <span className="flex gap-1.5">{[1, 0.5, 0.2].map((r) => <Chip key={r} on={lab.rate === r && lab.running} onClick={() => { lab.rate = r; lab.running = true; }}>{r}x</Chip>)}<Chip on={!lab.running} onClick={() => { lab.running = !lab.running; }}>{lab.running ? 'Pause' : 'Play'}</Chip></span>
          <span className="flex gap-1.5">{LAB_VIEWS.map((v) => <Chip key={v} on={lab.view === v} onClick={() => lab.look(v)}>{v}</Chip>)}</span>
        </div>
      </div>
    </div>
  );
}

export function TouchPad({ game }: { game: Game }) {
  const t = game.input.touch, hold = (on: () => void, off: () => void) => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.target as HTMLElement).setPointerCapture(e.pointerId); on(); }, onPointerUp: off, onPointerCancel: off, onContextMenu: (e: React.MouseEvent) => e.preventDefault() }), B = 'grid select-none place-items-center rounded-full border-2 border-parch/40 bg-ink/40 font-display font-black text-parch active:bg-amber active:text-ink';
  return (
    <div className="absolute inset-0 hidden touch-none pointer-coarse:block" style={{ pointerEvents: 'none' }}>
      <div className="pointer-events-auto absolute bottom-28 left-3 h-24 w-40 touch-none landscape:bottom-32 landscape:left-4 landscape:h-28 landscape:w-56 rounded-full border-2 border-parch/40 bg-ink/35" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const r = e.currentTarget.getBoundingClientRect(); t.steer = -((e.clientX - r.left) / r.width - 0.5) * 2.4; t.throttle ||= 1; }} onPointerMove={(e) => { if (!e.pressure && e.pointerType === 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); t.steer = -((e.clientX - r.left) / r.width - 0.5) * 2.4; }} onPointerUp={() => { t.steer = 0; }} onPointerCancel={() => { t.steer = 0; }}><div className="grid h-full place-items-center font-display text-xl font-bold text-parch/80">Steer</div></div>
      <div className="pointer-events-auto absolute bottom-28 right-3 grid grid-cols-2 gap-2.5 landscape:bottom-36 landscape:right-4"><button type="button" className={cn(B, 'size-16 landscape:size-20')} {...hold(() => { t.throttle = -1; }, () => { t.throttle = 1; })}>Brake</button><button type="button" className={cn(B, 'size-16 landscape:size-20 landscape:text-xl')} {...hold(() => { t.throttle = 1; t.boost = true; }, () => { t.boost = false; })}>Boost</button><button type="button" className={cn(B, 'size-16')} onPointerDown={() => game.input.press('horn')}>Horn</button><button type="button" className={cn(B, 'size-16')} {...hold(() => { t.hand = true; }, () => { t.hand = false; })}>Drift</button></div>
    </div>
  );
}
