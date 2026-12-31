import { useState } from "react";
import patch from "../assets/patch.txt?raw";
import report from "../assets/report.md?raw";
import validation from "../assets/validation.txt?raw";

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const APPLY = `git fetch origin arena/3b48aa68-frontier
git checkout ff0128e
git apply --index frontier-marine-flora-ff0128e.patch`;

const BUILD = `cmake --build Build/Editor --target MarineFloraValidation MarinePortrait
MarineFloraValidation
MarinePortrait giant_kelp kelp.png detail=1.4 vantage=2`;

const FILES: [string, string][] = [
  ["MarineSpecies.h", "Growth settings, specimen and the entry every species fills in"],
  ["ThallusGrowth", "Rings, openings, strap division, perforation and the recursion over organ plans"],
  ["ThallusFormulation", "Shared organs: stipes, blades, floats, holdfasts, crowns, rhizomes, forks"],
  ["Eight libraries", "Kelps, wracks, brown fans, reds, calcified algae, greens, seagrasses, estuary plants"],
  ["MarineRegister", "Joins the libraries and grows one specimen from its plan"],
  ["CurrentDeformation", "Surge and flutter; the vertex shader on this page evaluates the same formula"],
  ["MarineGenerator", "Registers marine.<token> with ProceduralGeometryRegistry"],
];

const TOUCHED: [string, string][] = [
  ["CMakeLists.txt", "New sources, one test and one tool"],
  ["ProceduralGeometry.cpp", "One include and one registration call"],
  ["Procedural/README.md, Exhibits/README.md, Plans/README.md, FolderStructure.md", "One entry each"],
];

function Code({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 rounded-lg bg-trench p-4">
      <pre className="m-0 overflow-x-auto font-mono text-[14px] leading-relaxed">{text}</pre>
      <button
        type="button"
        onClick={() => void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); })}
        className="mt-3 rounded-md bg-foam/12 px-3 py-1 text-[15px] hover:bg-foam/22"
      >
        {copied ? "Copied" : "Copy commands"}
      </button>
    </div>
  );
}

export function PatchSheet({ count }: { count: number }) {
  const summary = validation.trim().split("\n").find((line) => line.includes("specimens of")) ?? "";
  const kilobytes = Math.round(new Blob([patch]).size / 1024);
  return (
    <div className="absolute inset-0 overflow-y-auto bg-tide pt-20">
      <article className="mx-auto max-w-[1180px] px-5 pb-24 sm:px-8">
        <h1 className="max-w-[20ch] text-[clamp(2.2rem,5vw,4.2rem)] font-extrabold leading-[0.98]">{count || 84} species, one patch against ff0128e</h1>
        <p className="mt-4 max-w-[62ch] text-[19px] text-mist">The library lives in Engine/GeometrySpace/Procedural/MarineFlora and follows DrylandFlora: every plant is a single closed skin from holdfast to tip. The plants on this page are grown by that C++ code, compiled to WebAssembly.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => save("frontier-marine-flora-ff0128e.patch", patch)} className="rounded-md bg-kelp px-5 py-2.5 font-bold text-bark hover:bg-[#ffcd7c]">Download the patch ({kilobytes} KB)</button>
          <button type="button" onClick={() => save("MarineFloraReport.md", report)} className="rounded-md bg-foam/12 px-5 py-2.5 hover:bg-foam/22">Download the report</button>
        </div>

        <p className="mt-4 max-w-[62ch] text-mist">The full-size proof renders and this page are a second patch, frontier-marine-flora-proofs-ff0128e.patch, in the deliverables folder beside this one.</p>

        <div className="mt-14 grid gap-x-14 gap-y-12 lg:grid-cols-2">
          <section>
            <h2 className="text-[28px] font-extrabold">Apply it</h2>
            <Code text={APPLY} />
            <h2 className="mt-10 text-[28px] font-extrabold">Build and check</h2>
            <Code text={BUILD} />
            <p className="mt-3 text-mist">The tool also renders the four habitats: kelp_cathedral, coral_lagoon, seagrass_meadow and wrack_shore.</p>
          </section>
          <section>
            <h2 className="text-[28px] font-extrabold">What it adds</h2>
            <dl className="mt-3 space-y-2.5">
              {FILES.map(([name, purpose]) => (
                <div key={name}><dt className="font-bold">{name}</dt><dd className="m-0 text-mist">{purpose}</dd></div>
              ))}
            </dl>
            <h2 className="mt-10 text-[28px] font-extrabold">Existing files it touches</h2>
            <dl className="mt-3 space-y-2.5">
              {TOUCHED.map(([name, purpose]) => (
                <div key={name}><dt className="break-words font-bold">{name}</dt><dd className="m-0 text-mist">{purpose}</dd></div>
              ))}
            </dl>
          </section>
        </div>

        <section className="mt-14">
          <h2 className="text-[28px] font-extrabold">Validation result</h2>
          <p className="mt-2 max-w-[66ch] text-[19px]">{summary}</p>
          <p className="mt-2 max-w-[66ch] text-mist">Each species is grown with five settings and checked for one connected piece, no open or disputed edge, repeatable output, a still anchorage in the surge and a valid PolygonNetwork from the registry. Only the sea colander may have holes, because its blade is perforated.</p>
          <pre className="mt-4 max-h-[420px] overflow-auto rounded-lg bg-trench p-4 font-mono text-[13px] leading-relaxed text-mist">{validation.trim()}</pre>
        </section>
      </article>
    </div>
  );
}
