import { useCallback, useEffect, useRef, useState } from 'react';
import { type Banner, Game, type Mode, PAINTS, type Results as RaceResults, type Toast } from './game/game';
import type { Quality } from './game/world/world';
import { Hud, Touch } from './ui/Hud';
import { Lab } from './ui/Lab';
import { Menu, type Setup } from './ui/Menu';
import { Loading, Pause, Results } from './ui/Overlays';

const params = new URLSearchParams(location.search);
const isTouch = matchMedia('(pointer: coarse)').matches;
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
function initialQuality(): Quality['name'] {
  const q = params.get('q') ?? store.get('stampede.quality');
  if (q === 'low' || q === 'medium' || q === 'high') return q;
  return isTouch || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'low' : 'medium';
}

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null), built = useRef('');
  const [quality, setQ] = useState<Quality['name']>(initialQuality);
  const [game, setGame] = useState<Game | null>(null), [progress, setProgress] = useState(0), [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('menu'), [paused, setPaused] = useState(false), [muted, setMuted] = useState(false), [hints, setHints] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]), [banner, setBanner] = useState<Banner | null>(null), [results, setResults] = useState<RaceResults | null>(null);
  const [setup, setSetup] = useState<Setup>({ vehicle: 'ranger', color: PAINTS[1], race: 'full' });

  useEffect(() => {
    if (built.current === quality || !canvas.current) return; // StrictMode runs effects twice; one world is plenty
    built.current = quality;
    let g: Game | null = null;
    const c = canvas.current;
    setGame(null); setProgress(0);
    Game.create(c, quality, setProgress).then((made) => {
      if (built.current !== quality) { made.dispose(); return; }
      g = made;
      g.onMode = (m) => { setMode(m); setToasts([]); if (m === 'race') { setHints(true); setTimeout(() => setHints(false), 9000); } };
      g.onPause = setPaused; g.onBanner = setBanner; g.onResults = setResults;
      g.onToast = (t) => { setToasts((l) => [...l.slice(-3), t]); setTimeout(() => setToasts((l) => l.filter((x) => x.id !== t.id)), 1700); };
      const fit = () => g!.resize(c.clientWidth, c.clientHeight);
      fit(); new ResizeObserver(fit).observe(c);
      if (!params.has('manual')) g.start();
      (window as unknown as { __stampede: Game }).__stampede = g;
      setGame(g);
    }).catch((e: unknown) => { console.error(e); setError('This level needs WebGL 2. Try a current browser with hardware acceleration on.'); });
  }, [quality]);

  useEffect(() => { const hide = () => { if (document.hidden && game?.mode === 'race') game.setPaused(true); }; document.addEventListener('visibilitychange', hide); return () => document.removeEventListener('visibilitychange', hide); }, [game]);
  const setQuality = useCallback((q: Quality['name']) => { store.set('stampede.quality', q); setGame((g) => { g?.dispose(); return null; }); setQ(q); }, []);
  const start = useCallback(() => { setResults(null); game?.startRace(setup); }, [game, setup]);
  useEffect(() => { if (game) game.onConfirm = start; }, [game, start]);
  const mute = () => { if (!game) return; game.sound.start(); game.sound.setMuted(!muted); setMuted(!muted); };
  const racing = mode === 'race' || mode === 'intro';

  return (
    <main className="relative h-full w-full overflow-hidden" onPointerDown={() => game?.sound.start()}>
      <canvas key={quality} ref={canvas} className="absolute inset-0 h-full w-full" />
      {!game && <Loading progress={progress} error={error} />}
      {game && mode === 'menu' && <Menu game={game} setup={setup} setSetup={setSetup} onStart={start} onLab={() => game.openLab()} quality={quality} setQuality={setQuality} muted={muted} onMute={mute} />}
      {game && racing && <div className={mode === 'intro' ? 'opacity-0' : 'opacity-100 transition-opacity duration-500'}><Hud game={game} toasts={toasts} banner={banner} hints={hints && !isTouch} touch={isTouch} /></div>}
      {game && mode === 'intro' && <IntroCount game={game} onSkip={() => game.skipIntro()} />}
      {game && mode === 'race' && isTouch && !paused && <Touch game={game} />}
      {game && mode === 'race' && !paused && <button aria-label="Pause" onClick={() => game.setPaused(true)} className="absolute top-[4.6rem] left-1/2 grid size-10 -translate-x-1/2 place-items-center rounded-md bg-ink/45 hover:bg-ink/80"><svg viewBox="0 0 16 16" className="size-4" aria-hidden><path fill="currentColor" d="M3 2h4v12H3zM9 2h4v12H9z" /></svg></button>}
      {game && mode === 'lab' && <Lab game={game} onExit={() => game.toMenu()} />}
      {game && mode === 'finish' && results && <Results r={results} onAgain={start} onMenu={() => game.toMenu()} />}
      {game && paused && <Pause lab={mode === 'lab'} onResume={() => game.setPaused(false)} onRestart={start} onQuit={() => game.toMenu()} />}
    </main>
  );
}

/** Countdown lives outside the HUD so it can show while the HUD is still hidden. */
function IntroCount({ game, onSkip }: { game: Game; onSkip: () => void }) {
  const el = useRef<HTMLDivElement>(null), skip = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let id = 0, last = '';
    const loop = () => {
      id = requestAnimationFrame(loop);
      const c = game.hud.count;
      if (c !== last && el.current) { last = c; el.current.textContent = c; el.current.classList.remove('slam'); void el.current.offsetWidth; el.current.classList.add('slam'); if (skip.current) skip.current.style.display = c ? 'none' : ''; }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [game]);
  return (
    <>
      <div ref={el} className="legible pointer-events-none absolute inset-0 grid place-items-center pb-24 font-display text-[11rem] leading-none font-black md:text-[15rem]" />
      <button ref={skip} onClick={onSkip} className="legible absolute right-6 bottom-[calc(12%+1rem)] rounded px-4 py-3 font-display text-xl leading-none font-black text-bone/90 hover:text-amber">Skip</button>
    </>
  );
}
