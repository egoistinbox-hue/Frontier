import type { Results as R } from '../game/game';
import { cn } from '../utils/cn';
import { clock } from './Hud';

/** Keyboard users land on the main action without the panel scrolling to it. */
const focus = (n: HTMLButtonElement | null) => n?.focus({ preventScroll: true });
const PLACE = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Last'];
const big = 'rounded-md px-6 py-4 font-display text-2xl leading-none font-black transition-colors';

export function Loading({ progress, error }: { progress: number; error: string | null }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-ink">
      <div className="w-72 text-center">
        <h1 className="font-display text-7xl leading-none font-black">Stampede</h1>
        {error ? <p className="mt-4 text-rust">{error}</p> : <><div className="mt-5 h-1.5 overflow-hidden rounded-full bg-bone/15"><div className="h-full origin-left bg-amber transition-transform" style={{ transform: `scaleX(${progress})` }} /></div><p className="mt-3 text-dust">Rounding up the herd</p></>}
      </div>
    </div>
  );
}

export function Pause({ onResume, onRestart, onQuit, lab }: { onResume: () => void; onRestart: () => void; onQuit: () => void; lab: boolean }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-ink/70 p-6 backdrop-blur-sm" role="dialog" aria-modal aria-label="Paused">
      <div className="rise w-full max-w-md">
        <h2 className="font-display text-7xl leading-none font-black">Paused</h2>
        <div className="mt-6 flex flex-col gap-2">
          <button ref={focus} onClick={onResume} className={cn(big, 'bg-amber text-ink hover:bg-bone')}>Resume</button>
          {!lab && <button onClick={onRestart} className={cn(big, 'bg-bone/10 hover:bg-bone/25')}>Restart race</button>}
          <button onClick={onQuit} className={cn(big, 'bg-bone/10 hover:bg-bone/25')}>Back to menu</button>
        </div>
        {!lab && (
          <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-bone/85">
            {[['W A S D or arrows', 'Drive and steer'], ['Shift', 'Boost, spends Nerve'], ['Space', 'Handbrake'], ['E', 'Horn: splits the herd, raises its fury'], ['C', 'Change camera'], ['B', 'Look back'], ['R', 'Reset to the track'], ['M', 'Mute']].map(([k, v]) => <div key={k} className="contents"><dt className="font-semibold text-amber">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        )}
      </div>
    </div>
  );
}

export function Results({ r, onAgain, onMenu }: { r: R; onAgain: () => void; onMenu: () => void }) {
  const stats: [string, string | number][] = [['Near misses', r.near], ['Charges dodged', r.dodges], ['Bulls baited', r.baits], ['Bison jumped', r.hops], ['Things smashed', r.smashed], ['Hits taken', r.hits], ['Top speed', `${Math.round(r.topSpeed)} km/h`]];
  return (
    <div className="absolute inset-0 overflow-y-auto bg-gradient-to-r from-ink/95 via-ink/75 to-transparent">
      <div className="flex min-h-full max-w-2xl flex-col justify-center gap-7 p-5 md:p-10">
        <header className="rise">
          <p className="font-display text-3xl leading-none font-black text-amber">{r.rank}</p>
          <h1 className="mt-1 font-display text-8xl leading-[0.82] font-black md:text-9xl">{r.wrecked ? 'Totalled' : PLACE[r.place]}</h1>
          <p className="mt-4 text-xl text-bone/90"><b className="font-display text-3xl font-black tabular-nums">{r.score.toLocaleString('en-US')}</b> points{!r.wrecked && <> in <b className="font-display text-3xl font-black tabular-nums">{clock(r.time)}</b></>}</p>
        </header>
        <div className="rise grid gap-7 sm:grid-cols-2" style={{ animationDelay: '90ms' }}>
          <dl className="space-y-1.5">{stats.map(([k, v]) => <div key={k} className="flex justify-between border-b border-bone/15 pb-1.5"><dt className="text-bone/80">{k}</dt><dd className="font-display text-xl leading-tight font-black tabular-nums">{v}</dd></div>)}</dl>
          <ol className="space-y-1">{r.board.map((b, i) => <li key={b.name} className={cn('flex items-baseline gap-3 rounded px-3 py-1.5', b.you ? 'bg-amber text-ink' : 'text-bone/85')}><span className="w-4 font-display text-xl leading-none font-black">{i + 1}</span><span className="flex-1 font-semibold">{b.name}</span><span className="tabular-nums">{clock(b.time)}</span></li>)}</ol>
        </div>
        <div className="rise flex flex-wrap gap-3" style={{ animationDelay: '160ms' }}>
          <button ref={focus} onClick={onAgain} className={cn(big, 'bg-amber text-ink hover:bg-bone')}>Ride again</button>
          <button onClick={onMenu} className={cn(big, 'bg-bone/10 hover:bg-bone/25')}>Change rig or route</button>
        </div>
      </div>
    </div>
  );
}
