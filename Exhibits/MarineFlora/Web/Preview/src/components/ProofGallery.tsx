import { useEffect, useMemo, useState } from "react";
import type { SpeciesEntry } from "../flora/growth";
import { HABITATS } from "../flora/habitats";
import { PROOFS } from "../flora/proof";

interface Props {
  species: SpeciesEntry[];
  onOpen: (hash: string) => void;
}

interface Picture {
  key: string;
  title: string;
  botanical?: string;
  hash: string;
}

export function ProofGallery({ species, onOpen }: Props) {
  const [enlarged, setEnlarged] = useState<Picture>();
  const details = useMemo(() => species.filter((entry) => PROOFS[`detail_${entry.token}`]).map((entry) => ({ key: `detail_${entry.token}`, title: `${entry.name}, close up`, botanical: entry.botanical, hash: `species/${entry.token}` })), [species]);
  const groups = useMemo(() => {
    const joined = new Map<string, Picture[]>();
    for (const entry of species) if (PROOFS[entry.token]) joined.set(entry.group, [...(joined.get(entry.group) ?? []), { key: entry.token, title: entry.name, botanical: entry.botanical, hash: `species/${entry.token}` }]);
    return [...joined];
  }, [species]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && setEnlarged(undefined);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);

  const tile = (picture: Picture) => (
    <button key={picture.key} type="button" onClick={() => setEnlarged(picture)} className="group text-left">
      <img src={PROOFS[picture.key]} alt={`Render of ${picture.title}`} loading="lazy" className="aspect-[4/5] w-full rounded-md object-cover transition-transform duration-300 group-hover:scale-[1.015]" />
      <span className="mt-1.5 block font-medium leading-tight">{picture.title}</span>
      {picture.botanical && <span className="block text-[15px] italic leading-tight text-mist">{picture.botanical}</span>}
    </button>
  );

  return (
    <div className="absolute inset-0 overflow-y-auto bg-tide pt-20">
      <div className="mx-auto max-w-[1500px] px-5 pb-24 sm:px-8">
        <h1 className="max-w-[22ch] text-[clamp(2.2rem,5vw,4.2rem)] font-extrabold leading-[0.98]">Traced on the CPU from the engine’s own geometry</h1>
        <p className="mt-4 max-w-[62ch] text-[19px] text-mist">Every picture comes from the C++ ray tracer in the patch. It needs no graphics card, so anyone can reproduce it. These are not frames of Frontier’s Vulkan renderer.</p>
        <div className="mt-9 grid gap-4 md:grid-cols-2">
          {HABITATS.map((habitat) => PROOFS[habitat.id] && (
            <button key={habitat.id} type="button" onClick={() => setEnlarged({ key: habitat.id, title: habitat.name, hash: `habitat/${habitat.id}` })} className="text-left">
              <img src={PROOFS[habitat.id]} alt={`Render of the ${habitat.name.toLowerCase()}`} className="aspect-video w-full rounded-lg object-cover" />
              <span className="mt-1.5 block text-[19px] font-bold">{habitat.name}</span>
            </button>
          ))}
        </div>
        {details.length > 0 && (
          <section className="mt-14">
            <h2 className="text-[28px] font-extrabold">Close up</h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{details.map(tile)}</div>
          </section>
        )}
        {groups.map(([group, pictures]) => (
          <section key={group} className="mt-14">
            <h2 className="text-[28px] font-extrabold">{group}</h2>
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]">{pictures.map(tile)}</div>
          </section>
        ))}
      </div>
      {enlarged && (
        <div role="dialog" aria-modal="true" aria-label={enlarged.title} className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-trench/95 p-5" onClick={() => setEnlarged(undefined)}>
          <img src={PROOFS[enlarged.key]} alt={`Render of ${enlarged.title}`} className="min-h-0 max-w-full flex-shrink rounded-lg object-contain" />
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2" onClick={(event) => event.stopPropagation()}>
            <p className="text-[19px]"><span className="font-bold">{enlarged.title}</span>{enlarged.botanical && <em className="ml-2 text-mist">{enlarged.botanical}</em>}</p>
            <button type="button" autoFocus onClick={() => onOpen(enlarged.hash)} className="rounded-md bg-kelp px-4 py-1.5 font-bold text-bark hover:bg-[#ffcd7c]">See it move</button>
            <button type="button" onClick={() => setEnlarged(undefined)} className="rounded-md bg-foam/12 px-4 py-1.5 hover:bg-foam/22">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
