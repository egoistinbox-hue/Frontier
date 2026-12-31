import { useCallback, useEffect, useRef, useState } from "react";
import { GrowthPanel } from "./components/GrowthPanel";
import { PatchSheet } from "./components/PatchSheet";
import { ProofGallery } from "./components/ProofGallery";
import { SpeciesIndex } from "./components/SpeciesIndex";
import { depthText } from "./components/DepthGauge";
import { GrowthClient } from "./flora/client";
import { DEFAULT_SETTINGS, type GrowthSettings, type SpeciesEntry } from "./flora/growth";
import { HABITATS, ZONE_NAMES } from "./flora/habitats";
import { PROOFS } from "./flora/proof";
import { WaterStage, type StageFacts } from "./render/WaterStage";
import { cn } from "./utils/cn";

type View = { page: "habitat" | "species" | "proofs" | "patch"; token: string };

function readView(): View {
  const [page, token = ""] = window.location.hash.replace(/^#/, "").split("/");
  if (page === "species") return { page, token: token || "giant_kelp" };
  if (page === "proofs" || page === "patch") return { page, token: "" };
  return { page: "habitat", token: HABITATS.some((entry) => entry.id === token) ? token : HABITATS[0].id };
}

const PAGES: { page: View["page"]; label: string }[] = [
  { page: "habitat", label: "Habitats" },
  { page: "species", label: "Species" },
  { page: "proofs", label: "Proof renders" },
  { page: "patch", label: "Engine patch" },
];

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<WaterStage | undefined>(undefined);
  const [species, setSpecies] = useState<SpeciesEntry[]>([]);
  const [failure, setFailure] = useState<string>();
  const [view, setView] = useState<View>(readView);
  const [settings, setSettings] = useState<GrowthSettings>(DEFAULT_SETTINGS);
  const [facts, setFacts] = useState<StageFacts>();
  const [progress, setProgress] = useState<number | undefined>(0);
  const [surge, setSurge] = useState(0.45);
  const [ground, setGround] = useState(true);
  const [wire, setWire] = useState(false);
  const [sheet, setSheet] = useState<"index" | "growth">();
  const shown = useRef("");
  const busy = useRef(false);
  const queued = useRef<GrowthSettings | undefined>(undefined);

  const entry = view.page === "species" ? species.find((candidate) => candidate.token === view.token) ?? species[0] : undefined;
  const habitat = view.page === "habitat" ? HABITATS.find((candidate) => candidate.id === view.token)! : undefined;
  const live = view.page === "habitat" || view.page === "species";

  const open = useCallback((hash: string) => {
    window.location.hash = hash;
    setSheet(undefined);
  }, []);

  useEffect(() => {
    const change = () => setView(readView());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  useEffect(() => {
    const client = new GrowthClient();
    let current: WaterStage | undefined;
    let cancelled = false;
    client.load().then((register) => {
      if (cancelled) return;
      try {
        current = new WaterStage(canvas.current!, client, register);
        current.onPlanting = setFacts;
        stage.current = current;
      } catch {
        setFailure("This browser cannot open a WebGL 2 view, so the live plants stay hidden. The proof renders and the patch still work.");
      }
      setSpecies(register);
    }, () => setFailure("The growth module could not start in this browser. The proof renders and the patch still work."));
    const resize = () => current?.resize();
    window.addEventListener("resize", resize);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", resize);
      current?.dispose();
      client.dispose();
      stage.current = undefined;
      shown.current = "";
    };
  }, []);

  // Keep the subject in the part of the window that no panel covers
  useEffect(() => {
    const place = () => {
      const wide = window.innerWidth >= 1000;
      if (view.page === "habitat") stage.current?.setArea({ left: 0, right: 0, top: 0, bottom: 0 });
      else stage.current?.setArea(wide ? { left: 336, right: 316, top: 64, bottom: 168 } : { left: 0, right: 0, top: 64, bottom: 236 });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [view.page, species]);

  useEffect(() => {
    if (!habitat || !stage.current || shown.current === habitat.id) return;
    shown.current = habitat.id;
    setProgress(0);
    void stage.current.showHabitat(habitat, setProgress).then((result) => {
      if (!result) return;
      setFacts(result);
      setProgress(undefined);
    });
  }, [habitat, species]);

  const grow = useCallback(async (target: SpeciesEntry, wanted: GrowthSettings) => {
    if (!stage.current) return;
    const reframe = shown.current !== target.token;
    if (busy.current && !reframe) {
      queued.current = wanted;
      return;
    }
    shown.current = target.token;
    busy.current = true;
    const result = await stage.current.showSpecies(target, wanted, reframe);
    busy.current = false;
    if (result) {
      setFacts(result);
      setProgress(undefined);
    }
    const next = queued.current;
    queued.current = undefined;
    if (next && shown.current === target.token) void grow(target, next);
  }, []);

  useEffect(() => {
    if (entry) void grow(entry, settings);
  }, [entry, settings, grow, species]);

  useEffect(() => { if (stage.current) stage.current.surge = surge; }, [surge, species]);
  useEffect(() => { if (stage.current) stage.current.wire = wire && view.page === "species"; }, [wire, view.page, species]);
  useEffect(() => { stage.current?.setGroundVisible(ground || view.page !== "species"); }, [ground, view, species]);

  const step = useCallback((offset: number) => {
    if (!entry) return;
    const next = species[(entry.index + offset + species.length) % species.length];
    setSettings((previous) => ({ ...previous, seed: 1 }));
    open(`species/${next.token}`);
  }, [entry, species, open]);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || view.page !== "species") return;
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "Escape") setSheet(undefined);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [step, view.page]);

  const pick = (target: SpeciesEntry) => {
    setSettings((previous) => ({ ...previous, seed: 1 }));
    open(`species/${target.token}`);
  };

  const waiting = habitat && progress !== undefined;

  return (
    <div className="relative h-full overflow-hidden">
      <canvas ref={canvas} aria-label="Live view of the plants under water. Drag to look around." className={cn("absolute inset-0 size-full touch-none transition-opacity duration-1000", (waiting || failure) && "opacity-0")} />
      {habitat && PROOFS[habitat.id] && (
        <img key={habitat.id} src={PROOFS[habitat.id]} alt="" className={cn("pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-1000", waiting || failure ? "opacity-100" : "opacity-0")} />
      )}
      {live && <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-trench/60 to-transparent" />}
      {live && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[26rem] bg-gradient-to-t from-trench/85 to-transparent" />}

      {habitat && <div className="pointer-events-none absolute bottom-0 left-0 h-[min(100%,46rem)] w-[min(100%,64rem)]" style={{ background: "radial-gradient(ellipse at 0% 100%, rgb(6 47 57 / 0.92), rgb(6 47 57 / 0.66) 42%, transparent 72%)" }} />}

      {view.page === "proofs" && <ProofGallery species={species} onOpen={open} />}
      {view.page === "patch" && <PatchSheet count={species.length} />}

      <header className={cn("absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-4 px-3 py-3 sm:px-5", !live && "bg-tide")}>
        <a href="#habitat" className="over-water shrink-0 text-[21px] font-extrabold leading-none max-sm:hidden">Marine flora</a>
        <nav aria-label="Pages" className="flex gap-1 max-sm:w-full max-sm:justify-between">
          {PAGES.map(({ page, label }) => (
            <button
              key={page}
              type="button"
              aria-current={view.page === page ? "page" : undefined}
              onClick={() => open(page === "species" && entry ? `species/${entry.token}` : page)}
              className={cn("over-water whitespace-nowrap rounded-md px-2 py-1.5 font-medium transition-colors hover:bg-foam/15 max-sm:text-[15.5px] sm:px-3", view.page === page && "bg-foam text-trench [text-shadow:none] hover:bg-foam")}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {habitat && (
        <main className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-5 px-4 pb-5 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div key={habitat.id} className="rise over-water max-w-[640px]">
            <h1 className="text-[clamp(2.9rem,8vw,6.4rem)] font-extrabold leading-[0.9] tracking-[-0.015em]">{habitat.name}</h1>
            <p className="mt-3 max-w-[50ch] text-[19px] leading-snug">{habitat.text}</p>
            <ul className="pointer-events-auto mt-3 flex flex-wrap gap-x-4 gap-y-0.5 text-[17px]">
              {habitat.plantings.map(({ token }) => {
                const grower = species.find((candidate) => candidate.token === token);
                return grower && (
                  <li key={token}>
                    <button type="button" onClick={() => pick(grower)} className="over-water underline decoration-kelp decoration-2 underline-offset-4 transition-colors hover:text-kelp">{grower.name}</button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="pointer-events-auto shrink-0">
            <p className="over-water mb-2 h-6 text-[16px] tabular-nums lg:text-right" aria-live="polite">
              {failure ? "" : waiting ? `Growing the plants, ${Math.round((progress ?? 0) * 100)} %` : facts && `${facts.parts} plants, ${(facts.triangles / 1e6).toFixed(1)} million triangles, moving live`}
            </p>
            <div className="-mx-1 flex gap-2 overflow-x-auto p-1 max-lg:-mx-4 max-lg:px-4">
              {HABITATS.map((other) => (
                <button key={other.id} type="button" aria-current={other.id === habitat.id} onClick={() => open(`habitat/${other.id}`)} className="group w-[136px] shrink-0 text-left">
                  <span className={cn("block aspect-video overflow-hidden rounded-md bg-tide ring-2 transition-shadow", other.id === habitat.id ? "ring-kelp" : "ring-transparent group-hover:ring-foam/60")}>
                    {PROOFS[other.id] && <img src={PROOFS[other.id]} alt="" className="size-full object-cover" />}
                  </span>
                  <span className="over-water mt-1 block text-[16px] font-medium leading-tight">{other.name}</span>
                </button>
              ))}
            </div>
          </div>
        </main>
      )}

      {entry && (
        <>
          <SpeciesIndex species={species} selected={entry} onSelect={pick} className={cn("absolute bottom-4 left-4 top-16 z-20 w-[304px] max-[999px]:inset-x-3 max-[999px]:w-auto", sheet !== "index" && "max-[999px]:hidden")} />
          <GrowthPanel
            entry={entry} settings={settings} facts={facts} surge={surge} ground={ground} wire={wire}
            onSettings={setSettings} onSurge={setSurge} onGround={setGround} onWire={setWire}
            onVantage={(index) => { stage.current?.fly(entry.ground === 3 && index === 1 ? 1 : index); setSheet(undefined); }}
            className={cn("absolute right-4 top-16 z-20 max-h-[calc(100%-5rem)] w-[284px] max-[999px]:inset-x-3 max-[999px]:bottom-3 max-[999px]:top-auto max-[999px]:max-h-[72%] max-[999px]:w-auto", sheet !== "growth" && "max-[999px]:hidden")}
          />
          <main className={cn("pointer-events-none absolute bottom-5 left-[336px] right-[316px] z-10 max-[999px]:inset-x-4 max-[999px]:bottom-4", sheet && "max-[999px]:hidden")}>
            <div key={entry.token} className="rise over-water">
              <h1 className="text-[clamp(2.3rem,4.6vw,4.4rem)] font-extrabold leading-[0.92] tracking-[-0.01em]">{entry.name}</h1>
              <p className="mt-1.5 text-[clamp(1.2rem,1.9vw,1.6rem)] italic leading-tight">{entry.botanical}</p>
              <p className="mt-2 max-w-[58ch] text-[18px] leading-snug">{entry.diagnosis}.</p>
              <p className="mt-1 max-w-[70ch] text-[16px] leading-snug text-mist">{entry.range}. {ZONE_NAMES[entry.zone]}, {depthText(entry.shallow, entry.deep)}.</p>
            </div>
            <div className="pointer-events-auto mt-3 flex gap-2 min-[1000px]:hidden">
              <button type="button" onClick={() => setSheet("index")} className="flex-1 rounded-md bg-kelp px-3 py-2 font-bold text-bark">All species</button>
              <button type="button" onClick={() => setSheet("growth")} className="flex-1 rounded-md bg-foam/20 px-3 py-2 font-medium">Shape its growth</button>
            </div>
          </main>
          {sheet && <button type="button" aria-label="Close panel" onClick={() => setSheet(undefined)} className="absolute inset-0 z-[15] bg-trench/40 min-[1000px]:hidden" />}
        </>
      )}

      {failure && live && <p role="alert" className="panel absolute left-1/2 top-20 z-20 w-[min(440px,90%)] -translate-x-1/2 p-4">{failure}</p>}
    </div>
  );
}
