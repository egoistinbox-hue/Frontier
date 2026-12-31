import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Footprints,
  Maximize,
  Minimize,
  Mountain,
  Radius,
  Shuffle,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  Map as MapIcon,
  Expand,
  ShipWheel,
} from "lucide-react";
import { world, type State } from "./world";
import { names, type Town } from "./plan";
const modes = ["Aerial", "Street", "Drive"],
  icons = [Mountain, Footprints, ShipWheel];
function MapView({
  town,
  state,
  big,
}: {
  town: Town;
  state: State;
  big: boolean;
}) {
  const { x, z, yaw, blocked } = state,
    sz = big ? 365 : 146;
  return (
    <svg
      viewBox={
        big ? "-182 -200 365 365" : `${x - sz / 2} ${z - sz / 2} ${sz} ${sz}`
      }
      width="100%"
      height="100%"
      aria-label="Town route map"
    >
      <polyline
        points={town.rows.map((n) => `${n.x},${n.z}`).join(" ")}
        stroke="#739194"
        strokeWidth={16}
        fill="none"
      />
      {town.lots.map((l, i) => (
        <rect
          key={i}
          x={l.x - l.w / 2}
          y={l.z - l.d / 2}
          width={l.w}
          height={l.d}
          fill={l.kind === "pagoda" ? "#da984e" : "#ae9975"}
          opacity={l.kind === "pagoda" ? 1 : 0.4}
          transform={`rotate(${(-l.a * 180) / Math.PI} ${l.x} ${l.z})`}
        />
      ))}
      {town.edges.map((e, i) => (
        <line
          key={i}
          x1={e.a.x}
          y1={e.a.z}
          x2={e.b.x}
          y2={e.b.z}
          stroke={blocked === i ? "#f15537" : "#e6cea4"}
          strokeLinecap="round"
          strokeWidth={e.w * 0.48}
        />
      ))}
      <g transform={`translate(${x} ${z}) rotate(${(yaw * 180) / Math.PI})`}>
        <circle r="13" fill="#ed572c" opacity=".26" />
        <path
          d="M0 -10L7 7L0 4L-7 7Z"
          stroke="#fff5df"
          strokeWidth="1.35"
          fill="#ec4b22"
        />
      </g>
    </svg>
  );
}
function ambience() {
  const ctx = new AudioContext();
  let t = 0;
  function tone() {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.frequency.value = [293.66, 440, 392, 329.63, 220, 293.66, 196, 164.81][
      t++ % 8
    ];
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.066, ctx.currentTime + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 3);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 3);
  }
  tone();
  const timer = setInterval(tone, 1230);
  return () => {
    clearInterval(timer);
    ctx.close();
  };
}
export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof world> | null>(null);
  const [seed, seedTo] = useState(8421),
    [town, setTown] = useState<Town>(),
    [state, report] = useState<State>({
      x: 0,
      z: 30,
      yaw: 0,
      speed: 0,
      blocked: -1,
      distance: 0,
      turn: "",
    }),
    [mode, setMode] = useState(0),
    [district, setDistrict] = useState(0),
    [panel, show] = useState(""),
    [sound, mute] = useState(false),
    [full, setFull] = useState(false),
    [wind, setWind] = useState(1),
    [quality, setQuality] = useState(1),
    [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    const id = requestAnimationFrame(() => {
      const w = world(canvas.current!, seed, (s) => {
        report(s);
        setReady(true);
      });
      engine.current = w;
      setTown(w.town);
      w.settings(wind, quality);
    });
    return () => {
      cancelAnimationFrame(id);
      engine.current?.destroy();
      engine.current = null;
    };
  }, [seed]);
  useEffect(() => engine.current?.settings(wind, quality), [wind, quality]);
  useEffect(() => (sound ? ambience() : undefined), [sound]);
  useEffect(() => {
    function change() {
      setFull(!!document.fullscreenElement);
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") show("");
    }
    document.addEventListener("fullscreenchange", change);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      window.removeEventListener("keydown", esc);
    };
  }, []);
  function jump(m: number, i: number) {
    setDistrict(i);
    setMode(m);
    engine.current?.jump(m, i);
    show("");
  }
  function regenerate(s: number) {
    if (s !== seed) {
      setReady(false);
      setMode(0);
      setDistrict(0);
      seedTo(s);
    }
    show("");
  }
  const di = mode && town ? town.near(state) : district;
  return (
    <main>
      <canvas ref={canvas} />
      <div className="shade" />
      {!ready && <div className="loading">Building Yunzhou…</div>}
      <header>
        <div className="identity">
          <svg width="42" height="46" viewBox="0 0 42 46" aria-label="云州">
            <rect width="42" height="46" rx="5" fill="#b83822" />
            <g
              fill="none"
              stroke="#fff0ce"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 7H33M7 12H35M18 12L10 20H32L27 15M12 25V32Q12 37 8 40M7 27V32M17 27V32M22 25V39M27 27V32M33 25V40" />
            </g>
          </svg>
          <h1>Yunzhou</h1>
        </div>
        <div className="seed">
          <button onClick={() => show("Town seed")} title="Enter a seed">
            Seed <b>{seed}</b>
          </button>
          <button
            title="Generate another town"
            onClick={() => regenerate(Math.floor(1000 + Math.random() * 99000))}
          >
            <Shuffle size={17} />
          </button>
        </div>
        <nav>
          {[
            [
              sound ? Volume2 : VolumeX,
              sound ? "Mute" : "Play music",
              () => mute(!sound),
            ],
            [SlidersHorizontal, "Settings", () => show("Settings")],
            [
              full ? Minimize : Maximize,
              "Fullscreen",
              () =>
                full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen(),
            ],
          ].map(([Icon, label, act]: any) => (
            <button
              key={label}
              className="circle"
              onClick={act}
              title={label}
              aria-label={label}
            >
              <Icon size={19} />
            </button>
          ))}
        </nav>
      </header>
      <section className="location">
        <small>
          <i />
          District 0{di + 1} <span>/ 05</span>
        </small>
        <h2>{names[di]}</h2>
        <div className="arrows">
          <button
            title="Previous district"
            className="circle"
            onClick={() => jump(mode, (di + 4) % 5)}
          >
            <ChevronLeft />
          </button>
          <button
            title="Next district"
            className="circle"
            onClick={() => jump(mode, (di + 1) % 5)}
          >
            <ChevronRight />
          </button>
        </div>
      </section>
      <section className="controls">
        {mode === 2 && (
          <div className="speed">
            {Math.round(state.speed * 3.6)} km/h · {Math.round(state.distance)}{" "}
            m · Next: {state.turn}
          </div>
        )}
        <div className="switch">
          {icons.map((Icon, i) => (
            <button
              key={i}
              className={i === mode ? "active" : ""}
              onClick={() => jump(i, di)}
            >
              <Icon size={19} />
              {modes[i]}
            </button>
          ))}
        </div>
        <button className="hint" onClick={() => show("Controls")}>
          {
            [
              "Drag to orbit   ·   Scroll to zoom",
              "WASD to move   ·   Drag to look",
              "W to ride   ·   A / D to turn   ·   S to brake",
            ][mode]
          }
        </button>
      </section>
      <button
        className="mini"
        aria-label="Open town map"
        onClick={() => show("Town map")}
      >
        <div>{town && <MapView town={town} state={state} big={false} />}</div>
        <strong>N</strong>
        <span>
          <Expand size={14} />
        </span>
      </button>
      {mode !== 0 && (
        <div className="touch">
          {[ArrowLeft, ArrowUp, ArrowDown, ArrowRight].map((I, i) => {
            const code = ["KeyA", "KeyW", "KeyS", "KeyD"][i];
            return (
              <button
                className="circle"
                key={i}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  engine.current?.key(code, true);
                }}
                onLostPointerCapture={() => engine.current?.key(code, false)}
              >
                <I />
              </button>
            );
          })}
        </div>
      )}
      {panel && (
        <div className="overlay" onClick={() => show("")}>
          <article onClick={(e) => e.stopPropagation()}>
            <button className="close" title="Close" onClick={() => show("")}>
              <X />
            </button>
            <h3>{panel}</h3>
            {panel === "Town map" && town && (
              <>
                <div className="largeMap">
                  <MapView town={town} state={state} big />
                </div>
                <p>{town.edges.length} routes · Red marks the blocked route</p>
                {names.map((n, i) => (
                  <button key={n} className="row" onClick={() => jump(mode, i)}>
                    {n}
                    <ChevronRight size={16} />
                  </button>
                ))}
              </>
            )}
            {panel === "Settings" && (
              <>
                <label>
                  Wind strength{" "}
                  <input
                    type="range"
                    min="0"
                    max="2"
                    step=".1"
                    value={wind}
                    onChange={(e) => setWind(+e.target.value)}
                  />
                </label>
                <label>
                  Resolution
                  <select
                    value={quality}
                    onChange={(e) => setQuality(+e.target.value)}
                  >
                    <option value="0.6">Performance</option>
                    <option value="1">Standard</option>
                    <option value="1.3">High</option>
                  </select>
                </label>
                <button
                  className="row"
                  onClick={() => {
                    setMode(1);
                    setDistrict(di);
                    engine.current?.interior(di);
                    show("");
                  }}
                >
                  <Footprints size={18} />
                  Visit interior
                  <ChevronRight size={16} />
                </button>
                {[
                  ["Rendered views", Mountain],
                  ["Controls", Compass],
                  ["Town map", MapIcon],
                  ["Town seed", Radius],
                ].map(([label, Icon]: any) => (
                  <button
                    className="row"
                    key={label}
                    onClick={() => show(label)}
                  >
                    <Icon size={18} />
                    {label}
                    <ChevronRight size={16} />
                  </button>
                ))}
              </>
            )}
            {panel === "Town seed" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  regenerate(Number(new FormData(e.currentTarget).get("seed")));
                }}
              >
                <p>Enter a number to revisit a town layout.</p>
                <input
                  required
                  type="number"
                  min="0"
                  max="4294967295"
                  name="seed"
                  defaultValue={seed}
                />
                <button className="active">Generate town</button>
              </form>
            )}
            {panel === "Rendered views" && (
              <>
                <p>Seed 8421 · Open a full-size browser capture</p>
                <div className="gallery">
                  {[
                    "Riverfront",
                    "Street",
                    "Shop interior",
                    "Drive",
                    "Temple Quarter",
                    "Jade Gardens",
                    "Overhead",
                    "Cart at 170 m",
                  ].map((title, i) => (
                    <a
                      key={title}
                      href={`/renders/${i}.jpg`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img src={`/renders/${i}.jpg`} alt={title} />
                      {title}
                    </a>
                  ))}
                </div>
              </>
            )}
            {panel === "Controls" && (
              <>
                <p>
                  <b>Aerial</b> — Drag to orbit, scroll to zoom, WASD to pan.
                </p>
                <p>
                  <b>Street</b> — Free camera. Drag to look, WASD to move, E / Q
                  to rise or descend. Hold Shift to move faster.
                </p>
                <p>
                  <b>Drive</b> — Hold W to accelerate along the road. Tap A or D
                  before a junction to choose a branch. S brakes and turns back
                  at a stop. Space stops immediately. Blocked paths are skipped.
                </p>
                <p>Press R to reset the view or vehicle.</p>
              </>
            )}
          </article>
        </div>
      )}
    </main>
  );
}
