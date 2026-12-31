import { useEffect, useMemo, useRef, useState } from "react";
import type { SpeciesEntry } from "../flora/growth";
import { PROOFS } from "../flora/proof";
import { cn } from "../utils/cn";

interface Props {
  species: SpeciesEntry[];
  selected?: SpeciesEntry;
  onSelect: (entry: SpeciesEntry) => void;
  className?: string;
}

export function SpeciesIndex({ species, selected, onSelect, className }: Props) {
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = species.filter((entry) => {
      const text = `${entry.name} ${entry.botanical} ${entry.taxon} ${entry.group} ${entry.range}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
    const joined = new Map<string, SpeciesEntry[]>();
    for (const entry of found) joined.set(entry.group, [...(joined.get(entry.group) ?? []), entry]);
    return [...joined];
  }, [species, query]);

  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  return (
    <aside className={cn("panel flex min-h-0 flex-col overflow-hidden", className)} aria-label="Species">
      <div className="p-3 pb-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, order or sea"
          aria-label="Search species"
          className="w-full rounded-md bg-foam/10 px-3 py-2 placeholder:text-mist/80 focus:bg-foam/15"
        />
      </div>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-3">
        {groups.length === 0 && <p className="px-3 py-6 text-mist">Nothing in the library matches “{query}”. Try a sea, for example “Pacific”.</p>}
        {groups.map(([group, entries]) => (
          <section key={group}>
            <h2 className="sticky top-0 z-10 flex justify-between bg-trench px-2 py-1.5 text-[15px] font-bold text-mist">
              {group}
              <span className="font-normal tabular-nums">{entries.length}</span>
            </h2>
            <ul>
              {entries.map((entry) => (
                <li key={entry.token}>
                  <button
                    type="button"
                    aria-current={selected?.token === entry.token}
                    onClick={() => onSelect(entry)}
                    className={cn("flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-foam/10", selected?.token === entry.token && "bg-kelp text-bark hover:bg-kelp")}
                  >
                    {PROOFS[entry.token] ? <img src={PROOFS[entry.token]} alt="" loading="lazy" className="size-11 shrink-0 rounded object-cover object-[50%_60%]" /> : <span className="size-11 shrink-0 rounded bg-tide" />}
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate font-medium">{entry.name}</span>
                      <span className={cn("block truncate text-[15px] italic", selected?.token === entry.token ? "text-bark/85" : "text-mist")}>{entry.botanical}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
