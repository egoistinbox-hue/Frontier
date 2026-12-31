// Pictures traced on the CPU by Exhibits/MarineFlora/Code/WaterPortraitTracer.cpp from the same geometry.
const files = import.meta.glob("../assets/proof/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export const PROOFS: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1, -5), url]),
);
