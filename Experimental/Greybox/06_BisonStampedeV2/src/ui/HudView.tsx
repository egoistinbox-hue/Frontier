import { useEffect, useReducer, useRef } from 'react';
import type { Game, Hud } from '../game/game';
import { ACTS, FINISH } from '../game/world';
import { cn } from '../utils/cn';

/** Re-render a light overlay at ~30 Hz from the game's mutable HUD state. */
export function useTick(ms = 32) {
  const [, bump] = useReducer((n: number) => n + 1, 0), last = useRef(0);
  useEffect(() => { let id = 0; const f = (t: number) => { id = requestAnimationFrame(f); if (t - last.current >= ms) { last.current = t; bump(); } }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [ms]);
}
export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const ORD = ['1ST', '2ND', '3RD', '4TH'];
const TONE: Record<string, string> = { good: 'text-parch', gold: 'text-amber', bad: 'text-ember', warn: 'text-ember', info: 'text-parch/80' };

function Threats({ h }: { h: Hud }) {
  return (<>{h.threats.map((t, i) => {
    const x = Math.sin(t.angle), y = -Math.cos(t.angle), near = 1 - Math.min(1, t.dist / 45);
    return (
      <div key={i} className="absolute left-1/2 top-1/2" style={{ transform: `translate(calc(-50% + ${x} * min(38vw, 48vh)), calc(-50% + ${y} * 27vh))` }}>
        <svg viewBox="-30 -30 60 60" className={cn('size-20 drop-shadow-[0_0_14px_rgba(255,70,10,.7)]', t.stage ? 'animate-[pulse_.28s_linear_infinite]' : 'opacity-80')} style={{ transform: `rotate(${t.angle}rad) scale(${0.75 + near * 0.6})` }}>
          <path d="M0-24 20 8 0-3-20 8Z" fill={t.stage ? '#ff3b0f' : '#ff9a3c'} /><path d="M0-8 14 15 0 7-14 15Z" fill={t.stage ? '#ff3b0f' : '#ff9a3c'} opacity=".5" />
        </svg>
        <div className={cn('-mt-1 text-center text-sm font-black tracking-[.18em]', t.stage ? 'text-ember' : 'text-amber')}>{t.alpha ? 'ALPHA' : t.stage ? 'CHARGING' : 'BULL'} {Math.round(t.dist)}m</div>
      </div>);
  })}</>);
}

export function HudView({ game }: { game: Game }) {
  useTick(); const h = game.hud, now = performance.now(); const act = ACTS[h.act], actAge = game.clock - h.actAt, run = h.phase === 'run', boost = Math.round(h.boost * 100); void now;
  if (h.phase === 'menu' || h.phase === 'result') return null;
  return (
    <div className="pointer-events-none absolute inset-0 select-none overflow-hidden font-display text-parch">
      <div className="absolute inset-0 transition-opacity duration-200" style={{ opacity: h.hurt, background: 'radial-gradient(ellipse at center, transparent 45%, rgba(190,30,0,.62) 100%)' }} />
      <div className={cn('absolute inset-x-0 top-0 bg-black transition-all duration-700', h.letterbox ? 'h-[10vh]' : 'h-0')} /><div className={cn('absolute inset-x-0 bottom-0 bg-black transition-all duration-700', h.letterbox ? 'h-[10vh]' : 'h-0')} />
      {h.caption && <div className="absolute bottom-[12.5vh] left-[5vw] text-sm font-semibold tracking-[.3em] text-parch/85">{h.caption}</div>}
      {h.phase === 'intro' && <div className="absolute bottom-[3.6vh] right-[5vw] text-sm font-semibold tracking-[.18em] text-parch/70">Enter to skip</div>}

      {(run || h.phase === 'count') && <>
        <div className="hud-shade absolute inset-x-0 top-0 h-36" />
        <div className="absolute left-5 top-4 sm:left-8 sm:top-6"><div className="flex items-end gap-2 leading-none"><span className="text-[clamp(2.2rem,10.5vmin,4.6rem)] font-black">{ORD[h.place - 1]}</span><span className="pb-1 text-lg font-semibold text-parch/60 sm:pb-2">of 4</span></div><div className="mt-1 text-xl font-semibold tabular-nums text-parch/85">{clock(h.time)}</div></div>
        <div className="absolute right-5 top-4 text-right sm:right-8 sm:top-6"><div className="text-[clamp(1.6rem,7vmin,3.1rem)] font-black tabular-nums leading-none">{h.score.toLocaleString()}</div>
          {h.combo > 1 && <div className="mt-2 flex items-center justify-end gap-3"><div className="h-1.5 w-24 overflow-hidden bg-black/40"><div className="h-full bg-amber" style={{ width: `${h.comboT * 100}%` }} /></div><span className="text-2xl font-black text-amber">x{(1 + (h.combo - 1) * 0.25).toFixed(2).replace(/0$/, '')}</span></div>}</div>
        <div className="absolute left-1/2 top-5 w-[min(38vw,560px)] -translate-x-1/2 sm:top-7">
          <div className="relative h-1.5 bg-black/45">
            <div className="absolute inset-y-0 left-0 bg-parch/85" style={{ width: `${h.progress * 100}%` }} />{ACTS.slice(1).map((a) => <i key={a.name} className="absolute -top-1 h-3.5 w-0.5 bg-parch/60" style={{ left: `${(a.z0 / FINISH) * 100}%` }} />)}
            {h.rivals.map((r) => <i key={r.name} className="absolute -top-1 size-3.5 -translate-x-1/2 rounded-full border-2 border-black/60" style={{ left: `${r.p * 100}%`, background: r.color }} />)}<i className="absolute -top-2 size-5 -translate-x-1/2 rotate-45 border-2 border-black/70 bg-amber" style={{ left: `${h.progress * 100}%` }} />
          </div>
          <div className="mt-3 hidden text-center text-base font-bold tracking-[.12em] text-parch/90 sm:block">{act.title}</div>
        </div>
        {h.gate && run && <div className="absolute left-1/2 top-16 -translate-x-1/2 text-center sm:top-[4.9rem]"><svg viewBox="-12 -12 24 24" className="mx-auto size-6" style={{ transform: `rotate(${h.gate.angle}rad)` }}><path d="M0-10 8 8 0 3-8 8Z" fill="#ff9a3c" /></svg><div className="text-base font-bold tabular-nums">{Math.round(h.gate.dist)} m</div></div>}

        <div className="hud-shade absolute inset-x-0 bottom-0 h-44 rotate-180" />
        <div className="absolute bottom-5 right-5 w-[40vw] max-w-52 text-right sm:bottom-7 sm:right-8 sm:w-64 sm:max-w-none"><div className="flex items-end justify-end gap-2 leading-none"><span className="text-[clamp(2.8rem,14vmin,6.2rem)] font-black tabular-nums">{Math.round(h.speed)}</span><span className="pb-2 text-lg font-semibold text-parch/60">km/h</span></div>
          <div className="relative mt-2 h-3.5 bg-black/50"><div className={cn('absolute inset-y-0 right-0', h.boosting ? 'bg-ember' : 'bg-amber')} style={{ width: `${boost}%` }} /></div><div className="mt-1 flex justify-between text-sm font-semibold tracking-wide"><span className={cn('transition-opacity', h.draft ? 'text-amber opacity-100' : 'opacity-0')}>HERD DRAFT</span><span className="text-parch/70">Boost</span></div></div>
        <div className="absolute bottom-5 left-5 w-[36vw] max-w-44 sm:bottom-7 sm:left-8 sm:w-56 sm:max-w-none">
          <div className="flex justify-between text-sm font-semibold"><span className="text-parch/70">Truck</span><span className={cn('tabular-nums', h.health < 0.35 && 'text-ember')}>{Math.round(h.health * 100)}%</span></div><div className="mt-1 h-2.5 bg-black/50"><div className={cn('h-full transition-[width]', h.health < 0.35 ? 'bg-ember' : 'bg-parch')} style={{ width: `${h.health * 100}%` }} /></div>
          <div className="mt-3 flex justify-between text-sm font-semibold"><span className="text-parch/70">Horn (H)</span><span className={cn(h.heat > 0.55 ? 'text-ember' : 'text-parch/70')}>{h.heat > 0.55 ? 'Bulls angry' : h.horn >= 1 ? 'Ready' : ''}</span></div><div className="mt-1 h-1.5 bg-black/50"><div className="h-full bg-parch/80" style={{ width: `${h.horn * 100}%` }} /></div>
        </div>
        {h.time < 8 && <div className="absolute inset-x-0 bottom-[7vh] hidden justify-center gap-6 text-lg font-semibold text-parch/90 [text-shadow:0_1px_8px_rgba(0,0,0,.8)] pointer-fine:flex" style={{ opacity: Math.min(1, 8 - h.time) }}>{[['WASD', 'drive'], ['Shift', 'boost'], ['Space', 'drift'], ['H', 'horn']].map(([k, v]) => <span key={k}><b className="font-black text-amber">{k}</b> {v}</span>)}</div>}
        {run && <Threats h={h} />}
        {actAge > 0 && actAge < 3.6 && <div className="absolute inset-x-0 top-[22vh] text-center" style={{ opacity: Math.min(1, actAge * 3, (3.6 - actAge) * 1.8) }}><div className="text-xl font-semibold tracking-[.24em] text-amber">{act.name}</div><div className="mt-1 whitespace-nowrap font-stencil text-[clamp(2rem,min(9.5vw,13vh),6.6rem)] leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,.6)]">{act.title}</div><div className="mx-auto mt-3 max-w-xl px-6 text-[clamp(1rem,2.7vh,1.3rem)] font-medium text-parch/90 [text-shadow:0_1px_8px_rgba(0,0,0,.75)]">{act.brief}</div></div>}
        {h.count > 0 && <div key={h.count} className="absolute inset-0 grid place-items-center"><span className="animate-[slam_.7s_ease-out_both] font-stencil text-[24vh] leading-none drop-shadow-[0_8px_40px_rgba(0,0,0,.55)]">{h.count}</span></div>}
        <div className="absolute inset-x-0 bottom-[24vh] flex flex-col items-center gap-1">{h.toasts.map((t) => <div key={t.id} className="animate-[toast_2.4s_ease-out_both] text-center"><div className={cn('text-3xl font-black tracking-[.06em] drop-shadow-[0_2px_10px_rgba(0,0,0,.7)] sm:text-4xl', TONE[t.kind])}>{t.text}</div>{t.sub && <div className="text-base font-semibold text-parch/85 drop-shadow-[0_1px_6px_rgba(0,0,0,.8)]">{t.sub}</div>}</div>)}</div>
        {(h.wrong || h.flip) && <div className="absolute inset-x-0 top-[40vh] text-center text-3xl font-black text-ember">{h.wrong ? 'WRONG WAY' : 'STUCK? PRESS R'}</div>}
      </>}
    </div>
  );
}
