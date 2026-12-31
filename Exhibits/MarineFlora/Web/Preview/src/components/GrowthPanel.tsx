import type { CSSProperties } from "react";
import type { GrowthSettings, SpeciesEntry } from "../flora/growth";
import type { StageFacts } from "../render/WaterStage";
import { cn } from "../utils/cn";
import { DepthGauge } from "./DepthGauge";

interface Props {
  entry: SpeciesEntry;
  settings: GrowthSettings;
  facts?: StageFacts;
  surge: number;
  ground: boolean;
  wire: boolean;
  onSettings: (settings: GrowthSettings) => void;
  onSurge: (surge: number) => void;
  onGround: (visible: boolean) => void;
  onWire: (visible: boolean) => void;
  onVantage: (index: number) => void;
  className?: string;
}

function Dial({ label, reading, value, min, max, step, onChange }: { label: string; reading: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void }) {
  const share = `${((value - min) / (max - min)) * 100}%`;
  return (
    <label className="block">
      <span className="flex justify-between text-[16px] leading-snug">
        {label}
        <span className="tabular-nums text-mist">{reading}</span>
      </span>
      <input type="range" className="dial" style={{ "--share": share } as CSSProperties} min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between py-0.5 text-left">
      {label}
      <span className={cn("flex h-5 w-9 items-center rounded-full px-0.5 transition-colors", on ? "justify-end bg-kelp" : "bg-foam/25")}>
        <span className="size-4 rounded-full bg-foam" />
      </span>
    </button>
  );
}

const percent = (value: number) => `${Math.round(value * 100)} %`;

function measure(metres: number) {
  return metres >= 1 ? `${metres.toFixed(1)} m` : `${Math.round(metres * 100)} cm`;
}

export function GrowthPanel({ entry, settings, facts, surge, ground, wire, onSettings, onSurge, onGround, onWire, onVantage, className }: Props) {
  const change = (part: Partial<GrowthSettings>) => onSettings({ ...settings, ...part });
  const places = entry.ground === 3 ? ["Whole", "Close up"] : ["Whole", entry.ground === 0 ? "Holdfast" : "Base", "Close up"];
  return (
    <aside className={cn("panel overflow-y-auto overscroll-contain p-4", className)} aria-label="Growth">
      <DepthGauge shallow={entry.shallow} deep={entry.deep} />
      <div className="mt-3 flex gap-1.5">
        {places.map((label, index) => (
          <button key={label} type="button" onClick={() => onVantage(index)} className="flex-1 rounded-md bg-foam/12 px-1.5 py-1.5 text-[15px] leading-tight transition-colors hover:bg-foam/22">
            {label}
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-0.5">
        <Dial label="Maturity" reading={percent(settings.maturity)} value={settings.maturity} min={0} max={1} step={0.02} onChange={(maturity) => change({ maturity })} />
        <Dial label="Fertile tips and flowers" reading={percent(settings.fertility)} value={settings.fertility} min={0} max={1} step={0.02} onChange={(fertility) => change({ fertility })} />
        <Dial label="Steady current" reading={`${settings.current.toFixed(2)} m/s`} value={settings.current} min={0} max={1} step={0.02} onChange={(current) => change({ current })} />
        <Dial label="Grazing and wear" reading={percent(settings.wear)} value={settings.wear} min={0} max={1} step={0.02} onChange={(wear) => change({ wear })} />
        <Dial label="Detail" reading={`${settings.detail.toFixed(1)}×`} value={settings.detail} min={0.4} max={2} step={0.1} onChange={(detail) => change({ detail })} />
        <Dial label="Swell" reading={`${surge.toFixed(2)} m/s`} value={surge} min={0} max={1} step={0.02} onChange={onSurge} />
      </div>
      <button type="button" onClick={() => change({ seed: settings.seed + 1 })} className="mt-2.5 w-full rounded-md bg-kelp px-3 py-1.5 font-bold text-bark transition-colors hover:bg-[#ffcd7c]">
        Grow another one
      </button>
      <div className="mt-2">
        {entry.ground !== 3 && <Toggle label="Seabed" on={ground} onChange={onGround} />}
        <Toggle label="Wireframe" on={wire} onChange={onWire} />
      </div>
      {facts && (
        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0 text-[15.5px] leading-snug text-mist [&_dd]:text-right [&_dd]:tabular-nums [&_dd]:text-foam">
          <dt>Height</dt>
          <dd>{measure(facts.height)}</dd>
          <dt>Triangles</dt>
          <dd>{facts.triangles.toLocaleString("en-US")}</dd>
          <dt>Separate pieces</dt>
          <dd>{facts.parts}</dd>
          <dt>Open edges</dt>
          <dd>{facts.openEdges}</dd>
          <dt>Holes through the skin</dt>
          <dd>{facts.genus}</dd>
          <dt>Grown by C++ in</dt>
          <dd>{Math.max(1, Math.round(facts.milliseconds))} ms</dd>
        </dl>
      )}
    </aside>
  );
}
