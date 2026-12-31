import { useEffect, useRef } from 'react';
import type { Banner, Game, Hud as HudData, Toast } from '../game/game';
import { ACTS, FINISH_Z } from '../game/world/route';
import { cn } from '../utils/cn';

const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
export const clock = (t: number) => (Number.isFinite(t) ? `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}` : 'DNF');
const MARKERS = 5;

/** The game writes `hud` every frame; this reads it in its own loop and touches the DOM directly, so React never re-renders mid-race. */
export function Hud({ game, toasts, banner, hints, touch }: { game: Game; toasts: Toast[]; banner: Banner | null; hints: boolean; touch: boolean }) {
  const el = useRef<Record<string, HTMLElement | null>>({});
  const ref = (k: string) => (n: HTMLElement | null) => { el.current[k] = n; };
  useEffect(() => {
    let id = 0;
    const seen: Record<string, string> = {}, E = el.current;
    const text = (k: string, v: string) => { if (seen[k] !== v && E[k]) { E[k]!.textContent = v; seen[k] = v; } };
    const bar = (k: string, v: number) => { const s = v.toFixed(3); if (seen[k] !== s && E[k]) { E[k]!.style.transform = `scaleX(${s})`; seen[k] = s; } };
    const css = (k: string, p: string, v: string) => { const q = k + p; if (seen[q] !== v && E[k]) { E[k]!.style.setProperty(p, v); seen[q] = v; } };
    const loop = () => {
      id = requestAnimationFrame(loop);
      const h: HudData = game.hud;
      text('speed', String(Math.max(0, Math.round(h.speed)))); text('place', ORD[h.place] ?? ''); text('time', clock(h.time)); text('score', h.score.toLocaleString('en-US'));
      bar('nerve', h.nerve / 100); bar('health', h.health / 100); bar('fury', h.fury); bar('horn', h.horn); bar('comboT', h.comboT);
      css('nerve', 'background-color', h.boost ? '#fff2d6' : '#ffb34b'); css('health', 'background-color', h.health < 30 ? '#d9532c' : '#f4e9d3');
      css('combo', 'opacity', h.combo > 1 ? '1' : '0'); text('comboN', `×${h.combo}`); css('draft', 'opacity', h.draft > 0.25 ? '1' : '0');
      css('hornWrap', 'opacity', h.horn >= 1 ? '1' : '0.5');
      text('count', h.count); css('count', 'opacity', h.count ? '1' : '0');
      if (seen.countKey !== h.count && E.count) { seen.countKey = h.count; E.count.classList.remove('slam'); void E.count.offsetWidth; E.count.classList.add('slam'); }
      css('me', 'left', `${(h.progress * 100).toFixed(2)}%`); h.rivals.forEach((r, i) => css('r' + i, 'left', `${(r * 100).toFixed(2)}%`));
      for (let i = 0; i < 3; i++) css('life' + i, 'opacity', i < h.lives ? '1' : '0.22');
      for (let i = 0; i < MARKERS; i++) {
        const m = h.markers[i], n = E['m' + i]; if (!n) continue;
        if (!m) { css('m' + i, 'display', 'none'); continue; }
        css('m' + i, 'display', 'block'); n.style.left = `${m.x}%`; n.style.top = `${m.y}%`;
        const live = m.level >= 1, k = (m.alpha ? 1.45 : 1) * (live ? 1.12 + 0.12 * Math.sin(performance.now() / 55) : 0.75 + m.level * 0.35);
        n.style.transform = `translate(-50%,-50%) scale(${k.toFixed(3)})`; n.style.color = live ? '#ff5a2b' : '#ffb34b';
        const a = E['a' + i]; if (a) { a.style.opacity = m.off ? '1' : '0'; a.style.transform = `rotate(${m.ang}rad)`; }
        text('d' + i, `${Math.round(m.d)} m`);
      }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [game]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-ink/60 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink/65 to-transparent" />

      <div className="absolute top-4 left-4 md:top-6 md:left-8">
        <div ref={ref('place')} className="legible font-display text-6xl leading-[0.85] font-black md:text-7xl">6th</div>
        <div ref={ref('time')} className="legible mt-1 font-display text-2xl leading-none font-bold tabular-nums text-dust">0:00.0</div>
      </div>

      <div className="absolute inset-x-[27%] top-7 md:inset-x-[26%] md:top-9">
        <div className="relative h-1 rounded-full bg-bone/25">
          {ACTS.slice(1).map((a) => <i key={a.name} className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-bone/60" style={{ left: `${(a.from / FINISH_Z) * 100}%` }} />)}
          {[0, 1, 2, 3, 4].map((i) => <i key={i} ref={ref('r' + i)} className="absolute top-1/2 size-2 -translate-1/2 rounded-full bg-bone" />)}
          <i ref={ref('me')} className="absolute top-1/2 size-4 -translate-1/2 rotate-45 rounded-[3px] border-2 border-ink bg-amber" />
        </div>
      </div>

      <div className="absolute top-4 right-4 text-right md:top-6 md:right-8">
        <div ref={ref('score')} className="legible font-display text-4xl leading-none font-black tabular-nums md:text-5xl">0</div>
        <div ref={ref('combo')} className={cn('ml-auto w-28 opacity-0 transition-opacity', touch ? 'mt-32' : 'mt-2')}>
          <div ref={ref('comboN')} className="legible font-display text-4xl leading-none font-black text-amber">×2</div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-bone/20"><div ref={ref('comboT')} className="h-full origin-right bg-amber" /></div>
        </div>
      </div>

      <div className={cn('absolute left-4 space-y-3', touch ? 'top-28 w-32' : 'bottom-5 w-40 md:bottom-8 md:left-8 md:w-56')}>
        <Gauge label="Herd fury" r={ref('fury')} tone="bg-rust" />
        <div>
          <Gauge label="Chassis" r={ref('health')} tone="bg-bone" extra={<span className="flex gap-1">{[0, 1, 2].map((i) => <i key={i} ref={ref('life' + i)} className="block h-2 w-4 rounded-sm bg-bone" />)}</span>} />
        </div>
      </div>

      <div className={cn('absolute right-4 text-right', touch ? 'top-14 w-32' : 'bottom-5 w-48 md:right-8 md:bottom-8 md:w-64')}>
        <div ref={ref('draft')} className={cn('legible font-display text-xl leading-none font-black text-amber opacity-0 transition-opacity', touch ? 'absolute top-full right-0 mt-24 hidden' : 'mb-3')}>Running with the herd</div>
        <div className="legible flex items-baseline justify-end gap-2"><span ref={ref('speed')} className={cn('font-display leading-[0.82] font-black tabular-nums', touch ? 'text-5xl' : 'text-7xl md:text-8xl')}>0</span><span className="text-lg text-dust">km/h</span></div>
        <div className="mt-3"><Gauge label="Nerve" r={ref('nerve')} tone="bg-amber" tall /></div>
        <div ref={ref('hornWrap')} className={cn('mt-2', touch && 'hidden')}><Gauge label="Horn" r={ref('horn')} tone="bg-dust" /></div>
      </div>

      {Array.from({ length: MARKERS }, (_, i) => (
        <div key={i} ref={ref('m' + i)} className="absolute hidden">
          <span ref={ref('a' + i)} className="absolute top-1/2 left-1/2 -mt-10 -ml-10 grid size-20 place-items-start justify-center opacity-0"><svg viewBox="0 0 20 12" className="h-3 w-5" aria-hidden><path d="M10 0l10 12H0z" fill="currentColor" /></svg></span>
          <svg viewBox="0 0 64 48" className="h-9 w-12 drop-shadow-[0_2px_6px_rgba(23,17,12,.8)]" aria-hidden><path fill="currentColor" d="M4 2c-1 13 5 20 15 22l1 10 6 10h12l6-10 1-10c10-2 16-9 15-22-4 8-10 11-18 11H22C14 13 8 10 4 2z" /></svg>
          <span ref={ref('d' + i)} className="legible absolute top-full left-1/2 -translate-x-1/2 font-display text-lg leading-none font-black whitespace-nowrap" />
        </div>
      ))}

      <div className="absolute top-[24%] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cn('pop legible flex items-baseline gap-3 font-display leading-none font-black whitespace-nowrap', t.tone === 'epic' ? 'text-5xl text-amber' : t.tone === 'bad' ? 'text-4xl text-rust' : t.tone === 'good' ? 'text-3xl text-bone' : 'text-2xl text-bone/90')}>
            {t.text}{t.pts > 0 && <span className="text-[0.7em] text-dust">+{t.pts}</span>}
          </div>
        ))}
      </div>
      <div ref={ref('count')} className="legible absolute inset-0 grid place-items-center pb-24 font-display text-[11rem] leading-none font-black text-bone opacity-0 md:text-[15rem]" />
      {banner && (
        <div key={banner.id} className="banner absolute top-[52%] left-4 max-w-[80vw] md:left-8">
          <p className="legible font-display text-2xl leading-none font-bold text-amber">{banner.kicker}</p>
          <h2 className="legible font-display text-6xl leading-[0.9] font-black md:text-7xl">{banner.title}</h2>
          <p className="legible mt-2 text-lg text-bone/90 md:text-xl">{banner.line}</p>
        </div>
      )}
      {hints && (
        <ul className="rise legible absolute bottom-6 left-1/2 hidden -translate-x-1/2 gap-6 text-base whitespace-nowrap text-bone/90 lg:flex">
          {[['W A S D', 'drive'], ['Shift', 'spend Nerve'], ['Space', 'handbrake'], ['E', 'horn'], ['C', 'camera']].map(([k, v]) => <li key={k} className="flex items-center gap-2"><kbd className="rounded bg-bone px-2 py-0.5 font-display text-lg font-black text-ink [text-shadow:none]">{k}</kbd>{v}</li>)}
        </ul>
      )}
    </div>
  );
}
function Gauge({ label, r, tone, extra, tall }: { label: string; r: (n: HTMLElement | null) => void; tone: string; extra?: React.ReactNode; tall?: boolean }) {
  return (
    <div>
      <div className="legible flex items-center justify-between text-sm font-semibold text-bone/85"><span>{label}</span>{extra}</div>
      <div className={cn('mt-1 overflow-hidden rounded-[2px] bg-ink/60', tall ? 'h-3.5' : 'h-1.5')}><div ref={r} className={cn('h-full origin-left', tone)} /></div>
    </div>
  );
}

/** Thumb steering on the left, pedals on the right. Throttle is automatic on touch. */
export function Touch({ game }: { game: Game }) {
  const pad = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null), t = game.input.touch;
  useEffect(() => { t.active = true; return () => { t.active = false; t.steer = 0; t.brake = t.boost = false; }; }, [t]);
  const move = (e: React.PointerEvent) => {
    const b = pad.current!.getBoundingClientRect(), k = Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width - 0.5) * 2.3));
    t.steer = -k; if (knob.current) knob.current.style.transform = `translateX(${k * b.width * 0.34}px)`;
  };
  const end = () => { t.steer = 0; if (knob.current) knob.current.style.transform = ''; };
  const hold = (k: 'brake' | 'boost') => ({ onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); t[k] = true; }, onPointerUp: () => { t[k] = false; }, onPointerCancel: () => { t[k] = false; } });
  const btn = 'grid place-items-center rounded-full border-2 border-bone/50 bg-ink/45 font-display text-lg font-black text-bone active:bg-amber active:text-ink touch-none select-none';
  return (
    <>
      <div ref={pad} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => e.buttons && move(e)} onPointerUp={end} onPointerCancel={end} className="absolute bottom-8 left-5 grid h-24 w-52 touch-none place-items-center rounded-full border-2 border-bone/40 bg-ink/35">
        <div ref={knob} className="pointer-events-none size-16 rounded-full bg-bone/80" />
      </div>
      <button {...hold('boost')} className={cn(btn, 'absolute right-5 bottom-10 size-24')}>Boost</button>
      <button {...hold('brake')} className={cn(btn, 'absolute right-32 bottom-6 size-16')}>Brake</button>
      <button onPointerDown={() => game.horn()} className={cn(btn, 'absolute right-32 bottom-26 size-16')}>Horn</button>
    </>
  );
}
