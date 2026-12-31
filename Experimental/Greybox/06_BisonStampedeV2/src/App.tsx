import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine } from './game/engine';
import type { Phase } from './game/game';
import { HudView } from './ui/HudView';
import { LabPanel, Menu, Pause, Results, TouchPad } from './ui/Panels';

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null), [engine, setEngine] = useState<Engine | null>(null), [load, setLoad] = useState({ p: 0, label: 'Saddling up' }), [error, setError] = useState('');
  const [phase, setPhase] = useState<Phase>('menu'), [paused, setPaused] = useState(false), [lab, setLab] = useState(false), [muted, setMuted] = useState(false), lastAct = useRef(0);

  useEffect(() => {
    let live = true, made: Engine | null = null;
    Engine.create(canvas.current!, (p, label) => live && setLoad({ p, label })).then((e) => { made = e; if (!live) { e.dispose(); return; } e.game.onPhase = setPhase; (window as unknown as { stampede: Engine }).stampede = e; setEngine(e); if (new URLSearchParams(location.search).has('bison')) { e.openLab(); setLab(true); } }).catch((e: Error) => { console.error(e); if (live) setError(/webgl/i.test(e.message) ? 'This browser could not start WebGL 2, which the herd needs. Try a current desktop browser with hardware acceleration on.' : `The level failed to load: ${e.message}`); });
    return () => { live = false; made?.dispose(); };
  }, []);

  const pause = useCallback((on: boolean) => { if (!engine) return; engine.game.paused = on; engine.game.sound.suspend(on); setPaused(on); }, [engine]);
  useEffect(() => {
    if (!engine) return; const i = engine.game.input; i.enabled = phase !== 'menu' && !lab && !paused;
    i.onPause = () => { if (lab) return; const p = engine.game.hud.phase; if (p === 'run' || p === 'count') pause(!engine.game.paused); }; i.onAny = () => engine.game.skip();
  }, [engine, phase, lab, paused, pause]);

  const start = (act: number) => { if (!engine) return; lastAct.current = act; pause(false); engine.game.start(act); };
  const quit = () => { pause(false); engine?.game.menu(); };
  const mute = () => { setMuted(!muted); engine?.game.sound.setMuted(!muted); };

  return (
    <main className="fixed inset-0 overflow-hidden bg-ink">
      <canvas ref={canvas} className="absolute inset-0 size-full touch-none" aria-label="Stampede level" />
      {engine && !lab && <><HudView game={engine.game} />{phase === 'run' && !paused && <TouchPad game={engine.game} />}</>}
      {engine && !lab && phase === 'menu' && <Menu onStart={start} onLab={() => { engine.openLab(); setLab(true); }} muted={muted} onMute={mute} />}
      {engine && !lab && phase === 'result' && engine.game.hud.result && <Results r={engine.game.hud.result} onAgain={() => start(lastAct.current)} onMenu={quit} />}
      {engine && lab && <LabPanel engine={engine} onExit={() => { engine.closeLab(); setLab(false); }} />}
      {paused && <Pause onResume={() => pause(false)} onRestart={() => start(lastAct.current)} onQuit={quit} muted={muted} onMute={mute} />}
      {!engine && <div className="absolute inset-0 grid place-items-center bg-ink font-display text-parch"><div className="w-[min(80vw,30rem)]"><h1 className="font-stencil text-6xl sm:text-7xl">STAMPEDE</h1>{error ? <p className="mt-5 text-xl font-medium text-parch/90">{error}</p> : <><div className="mt-6 h-1.5 bg-parch/15"><div className="h-full bg-ember transition-[width] duration-300" style={{ width: `${load.p * 100}%` }} /></div><p className="mt-3 text-lg font-medium text-parch/75">{load.label}</p></>}</div></div>}
    </main>
  );
}
