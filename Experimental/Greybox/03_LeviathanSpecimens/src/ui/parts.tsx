import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function Bar({ v, color, className }: { v: number; color: string; className?: string }) {
  return (
    <span className={cn("block h-1 overflow-hidden rounded-full bg-white/15", className)}>
      <span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} />
    </span>
  );
}

export function Btn({
  on,
  children,
  onClick,
  title,
  className,
  tone = "plain",
}: {
  on?: boolean;
  children: ReactNode;
  onClick: () => void;
  title?: string;
  className?: string;
  tone?: "plain" | "solid";
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "rounded-md px-3 py-1.5 text-[16px] leading-tight transition-colors",
        tone === "solid" ? "bg-amber font-bold text-ink hover:bg-[#ffb958]" : on ? "bg-bone text-ink" : "text-bone hover:bg-white/12",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Slider({ label, value, onChange, min = 0, max = 1 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <label className="flex items-center gap-3 text-[15px]">
      <span className="w-24 shrink-0 text-dim">{label}</span>
      <input type="range" min={min} max={max} step={0.01} value={value} onChange={(e) => onChange(+e.target.value)} className="min-w-0 flex-1" />
    </label>
  );
}
