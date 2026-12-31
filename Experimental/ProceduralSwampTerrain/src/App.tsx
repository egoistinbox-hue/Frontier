import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  Route,
  Waves,
  Map,
  Maximize,
  Minimize,
  Box,
  X,
  CircleHelp,
} from "lucide-react";
import { ground } from "./terrain";
import { water, flora, waves } from "./marsh";

const views = [
  { title: "Trail", icon: Route, eye: [0, 4.2, 9], target: [0, 0, 3.65] },
  {
    title: "Water’s edge",
    icon: Waves,
    eye: [4.5, 2.15, 6.2],
    target: [4.9, 0, 2.8],
  },
  { title: "Overview", icon: Map, eye: [0, 20, 3], target: [0, 0, -2] },
];
function create(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(52, 1, 0.035, 110),
    controls = new OrbitControls(camera, canvas);
  scene.background = new T.Color("#dde4c5");
  controls.enableDamping = true;
  controls.maxPolarAngle = 1.46;
  controls.minDistance = 0.6;
  controls.maxDistance = 28;
  controls.screenSpacePanning = false;
  const sun = new T.DirectionalLight(0xffedc0, 2.5);
  sun.position.set(-6, 6, -4);
  scene.add(sun, new T.HemisphereLight(0xfffee6, 0x9e8774, 1.38));
  const sky = new T.DirectionalLight(0xd3eeff, 0.51);
  sky.position.set(0, 4, -4);
  scene.add(sky);
  const time = { value: 0 },
    materials: T.MeshPhongMaterial[] = [],
    geometries: T.BufferGeometry[] = [];
  function add(name: string, g: T.BufferGeometry, moving = false) {
    const wet = name === "water";
    const material = new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      shininess: wet ? 118 : 10,
      specular: wet ? 0x394544 : 0x090704,
      flatShading: wet,
    });
    if (moving) {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.seconds = time;
        shader.vertexShader =
          waves +
          "\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\ntransformed.y+=swell(position.xz);",
          );
      };
      material.customProgramCacheKey = () => name;
    }
    // Retain shared normals along cell borders, but only submit visible triangles.
    const bins = new globalThis.Map<number, number[]>(),
      pos = g.attributes.position,
      ids = g.index!.array;
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i],
        key = Math.floor(pos.getX(a) / 5) * 32 + Math.floor(pos.getZ(a) / 5);
      let bin = bins.get(key);
      if (!bin) {
        bin = [];
        bins.set(key, bin);
      }
      bin.push(a, ids[i + 1], ids[i + 2]);
    }
    for (const indices of bins.values()) {
      const cell = new T.BufferGeometry();
      for (const [key, attribute] of Object.entries(g.attributes))
        cell.setAttribute(key, attribute);
      cell.setIndex(indices);
      const bounds = new T.Box3(),
        point = new T.Vector3();
      for (const i of indices)
        bounds.expandByPoint(point.fromBufferAttribute(pos, i));
      cell.boundingSphere = bounds
        .expandByScalar(0.04)
        .getBoundingSphere(new T.Sphere());
      const mesh = new T.Mesh(cell, material);
      mesh.name = name;
      scene.add(mesh);
    }
    materials.push(material);
    geometries.push(g);
    console.info(
      name,
      g.attributes.position.count,
      "vertices",
      g.index!.count / 3,
      "triangles",
      JSON.stringify(g.userData),
    );
  }
  add("terrain", ground());
  add("water", water(), true);
  const { plants, pads } = flora(221);
  add("vegetation", plants);
  add("floating", pads, true);
  castSunlight(plants, pads, geometries);
  let dest: T.Vector3 | null = null,
    focus = new T.Vector3();
  function view(id: number) {
    dest = new T.Vector3(...views[id].eye);
    focus = new T.Vector3(...views[id].target);
  }
  view(0);
  camera.position.fromArray(views[0].eye);
  controls.target.copy(focus);
  controls.addEventListener("start", () => {
    dest = null;
  });
  function resize() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    time.value = now / 1000;
    if (dest) {
      const t = 1 - Math.exp(-dt * 6);
      camera.position.lerp(dest, t);
      controls.target.lerp(focus, t);
      if (camera.position.distanceTo(dest) < 0.005) dest = null;
    }
    controls.update();
    renderer.render(scene, camera);
  });
  return {
    view,
    wire: (v: boolean) =>
      materials.forEach((m) => {
        m.wireframe = v;
      }),
    dispose: () => {
      window.removeEventListener("resize", resize);
      renderer.setAnimationLoop(null);
      controls.dispose();
      materials.forEach((m) => m.dispose());
      scene.children.forEach((child) => {
        if (child instanceof T.Mesh) child.geometry.dispose();
      });
      renderer.dispose();
    },
  };
}
const panel =
  "bg-[#101912]/90 backdrop-blur-md border border-white/15 shadow-lg";
const tool =
  "size-9 sm:size-11 flex items-center justify-center rounded-full hover:bg-white/15 transition cursor-pointer";
export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof create> | null>(null);
  const [index, select] = useState(0),
    [wire, toggle] = useState(false),
    [full, expand] = useState(false),
    [help, show] = useState(false),
    [ready, load] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      engine.current = create(canvas.current!);
      load(true);
    });
    const update = () => expand(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => {
      cancelAnimationFrame(frame);
      engine.current?.dispose();
      document.removeEventListener("fullscreenchange", update);
    };
  }, []);
  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#1b271a] text-white select-none">
      <canvas
        ref={canvas}
        className="block w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive three-dimensional swamp terrain"
      />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center text-sm tracking-wide">
          Generating terrain…
        </div>
      )}
      <header className="absolute inset-x-2 top-4 sm:inset-x-7 sm:top-7 flex justify-between items-start pointer-events-none">
        <div
          className={`${panel} flex items-center gap-3 rounded-2xl pl-3.5 pr-5 py-3`}
        >
          <svg
            width="32"
            height="34"
            viewBox="0 0 32 34"
            fill="none"
            stroke="#d4fa86"
            strokeLinecap="round"
            strokeWidth="1.8"
          >
            <path d="M3 27h26M9 31h14M14 27V10M21 26V14M15 27Q13 17 3 14Q9 19 10 27M19 27Q21 18 30 17Q24 20 23 27" />
            <path strokeWidth="4.5" d="M14 4v7M21 8v6" />
          </svg>
          <div>
            <h1 className="font-semibold text-[21px] leading-6 tracking-tight">
              Mirelands
            </h1>
            <p className="text-[9px] font-semibold tracking-[.19em] uppercase text-[#d1e0c2] mt-1">
              Procedural swamp
            </p>
          </div>
        </div>
        <div className={`${panel} flex rounded-full p-1 pointer-events-auto`}>
          <button
            title="Toggle wireframe"
            aria-label="Toggle wireframe"
            aria-pressed={wire}
            className={`${tool} ${wire ? "text-[#d4fa86]" : ""}`}
            onClick={() => {
              engine.current?.wire(!wire);
              toggle(!wire);
            }}
          >
            <Box size={20} />
          </button>
          <button
            className={tool}
            title="Camera controls"
            aria-label="Camera controls"
            onClick={() => show(!help)}
          >
            {help ? <X size={20} /> : <CircleHelp size={20} />}
          </button>
          {document.fullscreenEnabled && (
            <button
              title="Toggle fullscreen"
              aria-label="Toggle fullscreen"
              className={tool}
              onClick={() =>
                full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              }
            >
              {full ? <Minimize size={19} /> : <Maximize size={19} />}
            </button>
          )}
        </div>
        {help && (
          <div
            className={`${panel} absolute right-0 top-16 p-5 text-sm rounded-2xl space-y-2 pointer-events-auto`}
          >
            <strong className="text-[#d4fa86]">Camera controls</strong>
            <p>Drag to orbit · Scroll or pinch to zoom</p>
            <p>Right-drag or use two fingers to pan</p>
            <p>Select a view to reset the camera.</p>
          </div>
        )}
      </header>
      <nav
        aria-label="Camera views"
        className={`${panel} absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 p-1.5 flex gap-1 rounded-full`}
      >
        {views.map(({ title, icon: Icon }, i) => (
          <button
            key={title}
            aria-pressed={index === i}
            onClick={() => {
              select(i);
              engine.current?.view(i);
            }}
            className={`flex gap-2 items-center whitespace-nowrap cursor-pointer rounded-full text-xs sm:text-sm font-medium py-3 px-2.5 sm:px-5 transition ${index === i ? "bg-[#d1f88a] text-[#1c2a14]" : "hover:bg-white/10"}`}
          >
            <Icon size={17} />
            {title}
          </button>
        ))}
      </nav>
    </main>
  );
}

// Project vertices into bins perpendicular to the sun rays. Test each leaf
// triangle against the rays in its bounds, baking visibility into vertex RGB.
function castSunlight(
  plants: T.BufferGeometry,
  pads: T.BufferGeometry,
  targets: T.BufferGeometry[],
) {
  const count = targets.reduce((n, g) => n + g.attributes.position.count, 0);
  const x = new Float32Array(count),
    z = new Float32Array(count),
    y = new Float32Array(count),
    blocked = new Uint8Array(count);
  const next = new Int32Array(count),
    head = new Int32Array(512 * 512).fill(-1);
  let start = 0;
  for (const g of targets) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++, start++) {
      y[start] = pos.getY(i);
      x[start] = (pos.getX(i) + y[start]) * 9 + 256;
      z[start] = (pos.getZ(i) + (y[start] * 2) / 3) * 9 + 256;
      const k = (x[start] | 0) * 512 + (z[start] | 0);
      next[start] = head[k];
      head[k] = start;
    }
  }
  start = 0;
  for (const g of targets) {
    if (g === plants || g === pads) {
      const ids = g.index!.array;
      for (let i = 0; i < ids.length; i += 3) {
        const a = start + ids[i],
          b = start + ids[i + 1],
          c = start + ids[i + 2],
          X = x[a],
          Z = z[a],
          u = x[b] - X,
          v = z[b] - Z,
          w = x[c] - X,
          h = z[c] - Z,
          D = u * h - v * w;
        if (Math.abs(D) < 0.0001) continue;
        const right = Math.max(X, x[b], x[c]),
          top = Math.max(Z, z[b], z[c]);
        for (let j = Math.floor(Math.min(X, x[b], x[c])); j <= right; j++)
          for (let l = Math.floor(Math.min(Z, z[b], z[c])); l <= top; l++) {
            for (let idx = head[j * 512 + l]; idx >= 0; idx = next[idx]) {
              if (blocked[idx]) continue;
              const dx = x[idx] - X,
                dz = z[idx] - Z,
                s = (dx * h - dz * w) / D,
                t = (dz * u - dx * v) / D;
              if (
                s >= 0 &&
                t >= 0 &&
                s + t <= 1 &&
                y[idx] + 0.021 < y[a] * (1 - s - t) + y[b] * s + y[c] * t
              )
                blocked[idx] = 1;
            }
          }
      }
    }
    start += g.attributes.position.count;
  }
  start = 0;
  for (const g of targets) {
    const colors = g.attributes.color.array;
    for (let i = 0; i < colors.length; i += 3)
      if (blocked[start++]) {
        colors[i] *= 0.38;
        colors[i + 1] *= 0.46;
        colors[i + 2] *= 0.54;
      }
  }
}
