import { useEffect, useState } from 'react';
import type { RaceMode } from '../game/bison/herd';
import { type Game, PAINTS } from '../game/game';
import { SPECS } from '../game/vehicle/vehicle';
import type { Quality } from '../game/world/world';
import { cn } from '../utils/cn';

export interface Setup { vehicle: (typeof SPECS)[number]['id']; color: number; race: RaceMode }
const MODES: { id: RaceMode; name: string; line: string }[] = [
  { id: 'full', name: 'Full run', line: 'Beside the herd, through it, then into it head-on.' },
  { id: 'with', name: 'With the herd', line: 'They run your way the whole route. Weave for the gaps.' },
  { id: 'against', name: 'Against the herd', line: 'Every horn is pointed at you. Closing speed: 190 km/h.' },
];

export function Menu({ game, setup, setSetup, onStart, onLab, quality, setQuality, muted, onMute }: {
  game: Game; setup: Setup; setSetup: (s: Setup) => void; onStart: () => void; onLab: () => void;
  quality: Quality['name']; setQuality: (q: Quality['name']) => void; muted: boolean; onMute: () => void;
}) {
  const i = SPECS.findIndex((s) => s.id === setup.vehicle), spec = SPECS[i];
  const [show, setShow] = useState(false);
  useEffect(() => { game.showCar(setup.vehicle, setup.color); }, [game, setup.vehicle, setup.color]);
  useEffect(() => { game.setShowroom(show); return () => game.setShowroom(false); }, [game, show]);
  const swap = (d: number) => setSetup({ ...setup, vehicle: SPECS[(i + d + SPECS.length) % SPECS.length].id });

  return (
    <div className="absolute inset-0 overflow-y-auto bg-gradient-to-t from-ink/90 via-ink/40 to-transparent md:bg-gradient-to-r md:from-ink/85 md:via-ink/30">
      <div className="flex min-h-full flex-col justify-end gap-5 p-5 pt-[34vh] md:flex-row md:items-end md:justify-between md:gap-10 md:p-10 md:pt-10">
        {/* on phones the wrappers dissolve so title, routes, rig and start button stack in reading order */}
        <div className="contents md:flex md:w-full md:max-w-[27rem] md:flex-col md:justify-between md:gap-5 md:self-stretch">
          <header className="rise order-1 md:order-none">
            <h1 className="legible font-display text-[clamp(4.2rem,19vw,7.6rem)] leading-[0.8] font-black tracking-tight text-bone">Stampede</h1>
            <p className="legible mt-6 max-w-[25rem] text-lg leading-snug text-bone/90">A valley full of bison is moving at fifty kilometres an hour. Be faster, and don&rsquo;t get hit.</p>
          </header>
          <div className="contents md:flex md:flex-col md:gap-5">
            <div role="radiogroup" aria-label="Route" className="rise order-2 flex flex-col gap-1 md:order-none" style={{ animationDelay: '60ms' }}>
              {MODES.map((m) => {
                const on = m.id === setup.race;
                return (
                  <button key={m.id} role="radio" aria-checked={on} onClick={() => { setSetup({ ...setup, race: m.id }); game.sound.tick(); }}
                    className={cn('flex flex-col rounded-md px-4 py-2.5 text-left transition-colors', on ? 'bg-ink/75' : 'hover:bg-ink/45')}>
                    <span className={cn('legible font-display text-3xl leading-none font-black', on ? 'text-amber' : 'text-bone')}>{m.name}</span>
                    <span className={cn('legible mt-1 leading-tight', on ? 'text-bone/90' : 'text-bone/70')}>{m.line}</span>
                  </button>
                );
              })}
            </div>
            <div className="rise sticky bottom-0 z-10 order-4 -mx-5 flex gap-3 md:order-none bg-gradient-to-t from-ink via-ink/90 to-transparent px-5 pt-8 pb-4 md:static md:m-0 md:bg-none md:p-0" style={{ animationDelay: '120ms' }}>
              <button onClick={onStart} className="flex-1 rounded-md bg-amber px-6 py-4 font-display text-3xl leading-none font-black text-ink transition-colors hover:bg-bone">Ride out</button>
              <button onClick={onLab} className="rounded-md bg-ink/90 px-5 font-display text-xl leading-none font-black transition-colors hover:bg-ink md:bg-ink/70">Motion Lab</button>
            </div>
            <footer className="order-5 flex md:order-none flex-wrap items-center gap-x-5 gap-y-2 text-sm text-bone/80">
              <label className="flex items-center gap-2">Graphics
                <select value={quality} onChange={(e) => setQuality(e.target.value as Quality['name'])} className="rounded bg-ink/80 px-2 py-1.5 text-bone">
                  <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
                </select>
              </label>
              <button onClick={onMute} aria-pressed={muted} className="py-1.5 underline decoration-bone/30 underline-offset-4 hover:text-bone">{muted ? 'Sound off' : 'Sound on'}</button>
            </footer>
          </div>
        </div>

        <section aria-label="Vehicle" className="rise order-3 w-full rounded-md bg-ink/75 p-4 md:order-none md:w-[23rem]" style={{ animationDelay: '180ms' }} onPointerEnter={() => setShow(true)} onPointerLeave={() => setShow(false)}>
          <div className="flex items-center justify-between gap-3">
            <button aria-label="Previous vehicle" onClick={() => { swap(-1); setShow(true); game.sound.tick(); }} className="grid size-11 place-items-center rounded-md bg-bone/10 hover:bg-bone/25"><Chevron flip /></button>
            <h2 className="font-display text-4xl leading-none font-black">{spec.name}</h2>
            <button aria-label="Next vehicle" onClick={() => { swap(1); setShow(true); game.sound.tick(); }} className="grid size-11 place-items-center rounded-md bg-bone/10 hover:bg-bone/25"><Chevron /></button>
          </div>
          <p className="mt-3 min-h-11 leading-snug text-bone/85">{spec.blurb}</p>
          <dl className="mt-3 grid grid-cols-3 gap-3">
            {spec.stats.map(([k, v]) => (
              <div key={k}><dt className="text-sm text-dust">{k}</dt><dd className="mt-1 h-1.5 overflow-hidden rounded-full bg-bone/15"><div className="h-full rounded-full bg-amber transition-[width] duration-300" style={{ width: `${v * 100}%` }} /></dd></div>
            ))}
          </dl>
          <div className="mt-4 flex gap-2.5" role="radiogroup" aria-label="Paint">
            {PAINTS.map((c) => (
              <button key={c} role="radio" aria-checked={c === setup.color} aria-label={`Paint #${c.toString(16)}`} onClick={() => { setSetup({ ...setup, color: c }); setShow(true); }}
                className={cn('size-8 rounded-full border-2 transition-transform hover:scale-110', c === setup.color ? 'scale-110 border-bone' : 'border-ink')} style={{ background: `#${c.toString(16).padStart(6, '0')}` }} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
export function Chevron({ flip }: { flip?: boolean }) {
  return <svg viewBox="0 0 24 24" className={cn('size-6', flip && 'rotate-180')} fill="none" stroke="currentColor" strokeWidth={3} aria-hidden><path d="M9 5l7 7-7 7" /></svg>;
}
