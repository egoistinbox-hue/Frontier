import { useEffect, useRef, useState } from 'react';
import { GAITS, type Gait, type Game } from '../game/game';
import { cn } from '../utils/cn';

const NOTES: Record<Gait, string> = {
  Idle: 'Breathing, weight shifts, ear flicks, a wandering gaze.',
  Graze: 'Muzzle to the grass, jaw working, brisket swaying.',
  Walk: 'Four-beat lateral sequence. The head nods twice a stride.',
  Trot: 'Diagonal pairs with a clear spring through the back.',
  Gallop: 'Hind legs drive, forelegs catch, then a gathered flight with every hoof off the ground.',
  Charge: 'Head low, horns forward, tail up. The tail is the warning.',
  Drive: 'W/S to move, A/D to turn, Shift to run flat out, Space to walk.',
};
const ACTS_ = [['hook', 'Horn hook'], ['paw', 'Paw ground'], ['buck', 'Buck'], ['stumble', 'Stumble'], ['shake', 'Shake off']] as const;
const VIEWS: [string, number, number][] = [['Side', -Math.PI / 2, 0.06], ['Three-quarter', -2.3, 0.14], ['Front', Math.PI, 0.05], ['Rear', -0.3, 0.2]];
const LEGS = ['Hind L', 'Hind R', 'Fore L', 'Fore R'];

export function Lab({ game, onExit }: { game: Game; onExit: () => void }) {
  const L = game.lab;
  const [gait, setGait] = useState<Gait>(L.gait), [rate, setRate] = useState(1), [legacy, setLegacy] = useState(false), [bones, setBones] = useState(false), [ready, setReady] = useState(false);
  const chart = useRef<HTMLCanvasElement>(null), speed = useRef<HTMLSpanElement>(null);
  useEffect(() => { L.rate = rate; L.legacy = legacy; L.bones = bones; }, [L, rate, legacy, bones]);
  useEffect(() => { L.yaw = -2.0; L.pitch = 0.1; L.dist = 8.2; setReady(true); return () => { L.rate = 1; L.legacy = false; L.bones = false; }; }, [L]);
  useEffect(() => {
    if (!ready) return;
    let id = 0;
    const loop = () => {
      id = requestAnimationFrame(loop);
      if (speed.current) speed.current.textContent = `${(Math.abs(L.speed) * 3.6).toFixed(0)} km/h`;
      const c = chart.current, g = c?.getContext('2d'); if (!c || !g) return;
      const W = c.width, H = c.height, row = H / 4; g.clearRect(0, 0, W, H);
      g.fillStyle = 'rgba(244,233,211,.12)'; for (let r = 0; r < 4; r++) g.fillRect(0, r * row + 3, W, row - 6);
      let x = W;
      for (let i = L.steps.length - 1; i >= 0 && x > 0; i--) { const s = L.steps[i], w = s[4] * 210; x -= w; for (let r = 0; r < 4; r++) if (s[r]) { g.fillStyle = r < 2 ? '#ffb34b' : '#f4e9d3'; g.fillRect(x, r * row + 3, w + 0.8, row - 6); } }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [L, ready]);

  const drag = (e: React.PointerEvent) => { if (!e.buttons) return; L.yaw -= e.movementX * 0.006; L.pitch = Math.max(-0.02, Math.min(1.25, L.pitch + e.movementY * 0.005)); };
  const chip = (on: boolean) => cn('rounded px-3 py-2 font-display text-lg leading-none font-black transition-colors', on ? 'bg-amber text-ink' : 'bg-bone/10 hover:bg-bone/25');
  return (
    <div className="absolute inset-0">
      <div className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing" onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag} onWheel={(e) => { L.dist = Math.max(4.5, Math.min(18, L.dist * (1 + e.deltaY * 0.001))); }} />
      <header className="pointer-events-none absolute top-4 left-4 max-w-sm md:top-7 md:left-8">
        <h1 className="legible font-display text-5xl leading-[0.9] font-black md:text-6xl">Motion Lab</h1>
        <p className="legible mt-2 text-bone/90">{NOTES[gait]}</p>
        <p className="legible mt-2 font-display text-3xl leading-none font-black text-amber"><span ref={speed}>0 km/h</span></p>
      </header>
      <button onClick={onExit} className="absolute top-4 right-4 rounded-md bg-ink/70 px-4 py-3 font-display text-xl leading-none font-black hover:bg-ink md:top-7 md:right-8">Back</button>

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/95 via-ink/80 to-transparent px-4 pt-14 pb-4 md:px-8 md:pb-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Gait">{GAITS.map((g) => <button key={g} role="radio" aria-checked={g === gait} className={chip(g === gait)} onClick={() => { setGait(g); game.setGait(g); }}>{g}</button>)}</div>
            <div className="flex flex-wrap gap-1.5">{ACTS_.map(([a, n]) => <button key={a} className={chip(false)} onClick={() => game.labAction(a)}>{n}</button>)}</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {VIEWS.map(([n, y, p]) => <button key={n} className="rounded px-2.5 py-1.5 text-sm font-semibold text-bone/85 hover:bg-bone/15" onClick={() => { L.yaw = y; L.pitch = p; }}>{n}</button>)}
              <span className="mx-1 h-5 w-px bg-bone/25" />
              {[1, 0.5, 0.2].map((r) => <button key={r} aria-pressed={rate === r} className={cn('rounded px-2.5 py-1.5 text-sm font-semibold', rate === r ? 'bg-bone text-ink' : 'text-bone/85 hover:bg-bone/15')} onClick={() => setRate(r)}>{r}× speed</button>)}
              <span className="mx-1 h-5 w-px bg-bone/25" />
              <button aria-pressed={bones} className={cn('rounded px-2.5 py-1.5 text-sm font-semibold', bones ? 'bg-bone text-ink' : 'text-bone/85 hover:bg-bone/15')} onClick={() => setBones(!bones)}>Skeleton</button>
              <button aria-pressed={legacy} className={cn('rounded px-2.5 py-1.5 text-sm font-semibold', legacy ? 'bg-bone text-ink' : 'text-bone/85 hover:bg-bone/15')} onClick={() => setLegacy(!legacy)}>Compare with old motion</button>
            </div>
          </div>
          <figure className="hidden w-[25rem] shrink-0 md:block">
            <figcaption className="mb-1 text-sm text-bone/80">Footfalls: a filled bar means that hoof is planted</figcaption>
            <div className="flex gap-2"><div className="flex flex-col justify-around text-xs text-dust">{LEGS.map((l) => <span key={l} className="whitespace-nowrap">{l}</span>)}</div><canvas ref={chart} width={680} height={176} className="h-[5.5rem] flex-1" /></div>
          </figure>
        </div>
      </div>
    </div>
  );
}
