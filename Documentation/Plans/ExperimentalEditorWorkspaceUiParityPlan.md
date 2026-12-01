# Experimental Editor Workspace UI 1:1 Parity Port — Plan

> **Status:** Re-baselining — Batch 0 foundations are present; the earlier Batch 1 header and its old-reference QC are superseded and must be corrected to `bb4242b` before Batch 2.
> **Prepared:** 2026-12-01 · Arena session branch `arena/a9d84c63-frontier`
> **Target application:** native **Frontier Editor** (`Frontier::Lifecycle::LaunchDesktopWorkspace`, `OpenWorldEditor = true`)
> **Latest QC:** the four C++ regression executables pass, but previous Batch 1 parity assertions validate the stale blueprint port—not the newly supplied source—and are not considered a Batch 1 acceptance gate.

---

## TL;DR

1. The native Frontier Editor viewport chrome is a faithful port of the **old** `Experimental/ProjectZeroEditor`
   markup (heading row + action row + footer). The design target is the **refined** workspace/toolbar design
   described in the task blueprint (Band 1 document header + Band 2 floating dock capsule + 5 data-driven
   workspaces). That is the gap to close.
2. Work proceeds in **batches**. Each batch: render the HTML reference → port to C++ → render C++ → numeric
   pixel diff → only then move on. Render Settings stay untouched.
3. The user has now supplied the actual updated reference: branch
   `eosclient0005-crypto/Frontier-@arena/1552dd30-frontier` at `bb4242b3d773570d5f1246f361c5acb59e05c450`.
   It contains the refined document header, unified workspace toolbar, level/workspace pickers, and `CheckStudioLobby.mjs`.
   The earlier source audit used the stale pre-refinement snapshot at `a0ff5faa39`; Batch 1 must be re-baselined.

---

## D1 — Which HTML revision is the ground truth?

| Option | Reference | Pros | Cons | Rating |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | Blueprint + commit description in the task brief | Useful summary of intended design | Incomplete versus latest implementation; not the pixel ground truth | ⭐⭐⭐ |
| **A2** | `eosclient0005-crypto/Frontier-@arena/1552dd30-frontier` at old tip `a0ff5faa39` | Real source at the time of initial audit | Stale checkout; no refined workspace toolbar | ⭐⭐ |
| **A3** | `eosclient0005-crypto/Frontier-@arena/1552dd30-frontier` at latest `bb4242b3d773570d5f1246f361c5acb59e05c450` | Exact refined source, UI markup, styling, behavior, and checks | Requires fetching latest source into scratch | ⭐⭐⭐⭐⭐ |

**Updated decision (2026-12-01):** user supplied and designated **A3** as the current reference. Use the live
branch head / commit `bb4242b3d773570d5f1246f361c5acb59e05c450`, not the stale repo snapshot at `a0ff5faa39`.
The branch resolves to this exact commit, three commits ahead of the stale snapshot. Use the actual HTML/CSS/JSX
and available validation scripts as the ground truth. The earlier A1-only and existing-HTML-only comparison
decisions were made because the latest source was missing and are superseded. Do not synthesize cards.

**Updated source verification:**

| Check | Result |
| :--- | :--- |
| `arena/1552dd30-frontier` branch head | `bb4242b3d773570d5f1246f361c5acb59e05c450` (confirmed via GitHub API) |
| Compare `a0ff5faa39...bb4242b` | 3 commits ahead; includes refined `Editor.jsx`, `Editor.css`, built `index.html`, `StudioLobbyScene.js`, `StudioViewport.js`, and `CheckStudioLobby.mjs` |
| `.vp-tools-bar`, `.vp-tool-group-sep`, `.vp-utility-well` | Present in latest source; absent in stale checked-out source |
| Rendered latest HTML at 1840×980 | Chromium reached DOM; actual top document bar 60.44px and tool capsule 48px, responsive width 1180px |
| `CheckStudioLobby.mjs` | PASS 7/7 after installing test-only `jsdom` under the scratch reference checkout; includes 6-level switching, direct query boot states, live HTTP assets, WebGL mock checks, GRIT physics, and T-Rex rigging |

---

## D2 — Theme colour handling

| Option | Rule | Effect | Rating |
| :--- | :--- | :--- | :--- |
| **B1** | Port geometry, spacing, radii, typography, icons, states 1:1. Keep the Frontier theme palette; map the reference's neutral surfaces onto the existing `WorkspaceSurfaceColors` tokens. | Honors "except the theme colour"; no app-wide recolour | ⭐⭐⭐⭐⭐ |
| **B2** | Also swap the accent ramp to the blueprint sage (`#2f3525` / `#c4d498` / `#f1f6d2`) | Closest to blueprint pixels | ⭐⭐⭐ |
| **B3** | Full blueprint palette override (surfaces + accent) | Highest pixel match; touches every pane | ⭐⭐ |

**Decision (2026-12-01):** user selected **B1**. Accent **roles** (active tool, active workspace badge, toggled
utility, non-default debug) are ported 1:1; accent **values** resolve through `WorkspaceSurfaceColors` so the app
theme is unchanged. Blueprints' role→token map is fixed in Batch 0 so B2/B3 is a one-line rebaseline.

---

## D3 — Sandbox repository setup

The session sandbox (`egoistinbox-hue/Frontier@arena/a9d84c63-frontier`) was cloned from an **empty `main`**
(`7f50c7e`, `README.md` only). The task repo is `eosclient0004/Frontier@arena/f4720d88-frontier`
(`7634ed0ad9`).

| Option | Setup | Patch size | Risk | Rating |
| :--- | :--- | :--- | :--- | :--- |
| **C1** | Seed the whole target snapshot into the sandbox | ~650 MB / 4083 files | Exceeds the 128 MB patchset cap; slow push | ⭐ |
| **C2** | Keep the branch **changed-files-only**: fetch the target into scratch for reference, write only new/edited files into the sandbox | tens of KB | Orchestrator must apply the branch over the target | ⭐⭐⭐⭐ |
| **C3** | Seed target, but commit only the changed paths (sparse checkout + explicit add) | tens of KB | Same as C2, plus a confusing tree | ⭐⭐ |

**Decision (2026-12-01):** user selected **C2** — changed-files-only branch. Base every edited file on
`7634ed0ad9` exactly.

---

## D4 — Batch order

| Option | Order | Rationale | Rating |
| :--- | :--- | :--- | :--- |
| **E1** | Tokens → Band 1 → Band 2 → workspaces → bottom dock → parity sweep | Bottom-up; each batch is independently reviewable | ⭐⭐⭐⭐⭐ |
| **E2** | Whole viewport in one batch | Faster | Large review surface; hard to isolate regressions | ⭐⭐ |

**Decision (2026-12-01):** user accepted **E1**.

---

## 1. Source of truth

| Item | Value |
| :--- | :--- |
| Target repo | `eosclient0004/Frontier` |
| Base revision | `arena/f4720d88-frontier` @ `7634ed0ad9` ("Optimize Pass-3 SurfelDirectLighting…") |
| Reference repo | `eosclient0005-crypto/Frontier-` @ `arena/1552dd30-frontier` (current head `bb4242b3d773570d5f1246f361c5acb59e05c450`; refined UI source) |
| Reference folder | `Experimental/ProjectZeroEditor/` at `bb4242b` (`Editor.jsx` 4039 ln, `Editor.css` 4203 ln, standalone 11.06 MB `index.html`, plus scene/viewport modules) |
| Blueprint | Task brief §1–§4 (workspaces, UI anatomy, design system, C++ port mapping) |
| Out of scope | Render Settings sheet + Render menu (different design); simulation/playback internals; engine rendering; Shipping profile |

---

## 2. Target design system (from blueprint §3)

### 2.1 Surfaces

| Layer | Blueprint value | Frontier token (B1) |
| :--- | :--- | :--- |
| Document header | `#151619` | `FooterBackground` `#151515` (nearest) |
| Dock capsule gradient | `#1c1e23 → #15171b`, 1px border 8% white | `DockBackground` `#121212` + `HairlineLight` |
| Inset wells | `#0d0e11` / 26% black, 7.5% white border | `ModeStripRecess` `#090909` / `DeepRecess` `#111111` |
| Bottom dock glass | `rgba(20,22,26,0.90)` + `blur(14px)`, 11% white border | `DockBackground` @ 90% + `HairlineLight` |

### 2.2 Accent roles (strict discipline)

| Role | Blueprint | Frontier token |
| :--- | :--- | :--- |
| Active tool circle | fill `#2f3525`, border `#c4d498` @54%, ink `#f1f6d2` | `ShowcaseSage` `#A2B87C` family |
| Active workspace badge | same | `ShowcaseWarmGold` `#DEC193` |
| Toggled utility | same | `PreviewGoldInk` `#BFA27A` |
| Non-default Debug pill | same | `SelectionAmber` `#FFB454` |
| Resting pills / Done | neutral `rgba(255,255,255,0.045)` | `GenericSurface` `#1A1A1A` |

### 2.3 Geometry

| Element | Blueprint |
| :--- | :--- |
| Dock capsule | radius 16, min-height 48, padding `6px 8px`, margin `0 16px 10px` |
| Tool circle | 34×34, radius 50%, gap 4, 16px icon @ stroke 1.5 |
| Sub-group divider | 1×15, margin `0 3px`, 7.5% white |
| Cluster divider | 1×20, 11% white |
| Pill / button | height 32, radius 999, padding `0 12px`, 11px medium UI font |
| Paint swatch | 32×32, radius 50%, 2px white ring @28% |
| Utility well | padding 2, radius 999; ghost icons 28×28, 15px glyph |
| Popover | radius 16, width 304–390, 8px anchor gap, flips up at bottom dock |
| Compact breakpoint | ≤1180px → circles 32, pills 30 |

---

## 3. Current native implementation audit

Owners: `Engine/Components/Panes/ViewportPanel.cpp` (3415 ln), `OutlinerPanel.cpp` (2488),
`InspectorPanel.cpp` (1989), `WorkspaceAppearance.cpp` (2186), `Engine/Components/Docking/*`,
`Engine/Components/Controls/*`, `Engine/Lifecycle/EditorLifecycle.cpp` (4421).

| # | Element | Current native behaviour | Target (blueprint) | Gap |
| :---: | :--- | :--- | :--- | :--- |
| G1 | Document header | `Scene` + folder icon + `N constructed` + gold **PREVIEW** tag; right = icon-bearing `ExecutionModeStrip` | `.vp-doc-bar`: left `STUDIO LOBBY · {LevelSummary}` eyebrow + functional level picker; right cached/workspace caption + text-only Edit/Sim/Play selector; latest measured min-height 58px and 60.44px rendered | source content, geometry, level picker behavior, mode styling |
| G2 | Band 2 container | full-width action row, no capsule | inset floating capsule, radius 16, gradient + inner highlight | surface |
| G3 | Tools | `Construct` cream pill 134×31 + `Ctrl+A`; `Focus` 39×31; projection pill 158×31 | grouped 34px circles with `BreakBefore` dividers; 1 option pill; 1 debug pill | invented controls, geometry |
| G4 | Workspaces | none (single Scene document) | 5 swappable `WorkspaceSpec` strips + per-workspace memory | missing |
| G5 | Done pill | absent | shown when workspace ≠ Object | missing |
| G6 | Workspace picker | absent | popover, `Top \| Bottom` dock switch, 5 entries + `Alt+1..5` | missing |
| G7 | Utility well | 3 loose 39×31 capsules (Split, Diagnostics, Render) | 6 borderless 28px ghosts in one 999px well (Dock, Construct, Frame, Split, Diagnostics, Settings) | invented `Render` button; grouping |
| G8 | Debug dropdown | `Debug: <name>` pill, always visible | single Debug pill, accent only when non-default | label + accent rule |
| G9 | Bottom dock | absent | blurred glass capsule above footer, popover opens upward | missing |
| G10 | Footer | `READY` + `CONSTRUCTED n · n visible · Quality · SPLIT VIEW` | telemetry bar aligned to 16px dock edges | content + alignment |
| G11 | Accent | gold/amber used on PREVIEW tag, active tool, Construct hover | strict 4-role sage discipline | discipline |
| G12 | Outliner heading | `Outliner` / `LayerStack` text | reference heading row | verify in parity sweep |
| G13 | Inspector heading | breadcrumb + 25px Light title + eyebrow + `+ Add notes` | reference heading | verify in parity sweep |
| G14 | Inspector cards | PROPERTIES caption, 2×2 quick tiles, transform table, notes | reference cards | verify in parity sweep |

Items G12–G14 were previously ported against the stale snapshot. Re-verify all three against `bb4242b`; do not treat prior parity assumptions as acceptance evidence.

---

## 4. Batch plan

| Batch | Scope | New / changed units | Exit criterion |
| :---: | :--- | :--- | :--- |
| **0** | Foundations | `WorkspaceSurfaceColors` role tokens; `WorkspaceSpec` registry (`Engine/Workspaces/EditorWorkspaceSpec.{h,cpp}`); `ToolbarState` (per-workspace maps); shared `ToolCircle` / `DockCapsule` / `UtilityWell` / `WorkspacePopover` primitives | Token fixture render matches blueprint §2 numerically; spec table unit-checked |
| **1** | Refined document header (re-baseline required) | `ViewportPanel::Render`, live document-level header, real level picker, status caption, text-only run-mode selector | Match latest `.vp-doc-bar` size, text, responsive metrics, and click/keyboard states; prior 44px blueprint header is superseded |
| **2** | Band 2 top dock (Object) | capsule surface, tool circles + dividers, option pill, debug pill, Done, projection pill, utility well | Object-workspace strip pixel match |
| **3** | Workspaces Mesh/UV/Paint/Terrain | spec rows, per-workspace memory, `Alt+1..5`, RunMode gating | all 5 strips render from one generic renderer; state persists across switches |
| **4** | Bottom dock | glass capsule, footer alignment, popover flip | bottom-dock capture matches |
| **5** | Parity sweep | Outliner heading/footer, Inspector heading/cards vs reference | card-region diffs ≤ tolerance |
| **6** | Regression | `WorkspacePanesValidation`, `DockingValidation`, `LifecycleValidation`, `git diff --check` | green; proof sheet updated |

Render Settings are excluded from every batch.

---

## 5. Quality-control loop (per batch, mandatory)

1. **Render the actual source first.** Serve the fetched `bb4242b` `Experimental/ProjectZeroEditor/` on a separate
   local port; capture the real HTML at 1840×980 and record DOM-computed measurements, including responsive
   container states and interactive states. No synthetic replacement cards.
2. **Port** only after source capture and DOM measurement exist.
3. **Render C++.** Build the editor profile and capture the same region at the same dimensions and state.
4. **Compare numerically.** Pixel diff / SSIM / color statistics against the actual rendered source, with the
   predeclared font-raster tolerance. Also assert exact layout metrics, control order, accessible labels, and
   interactive state transitions from source.
5. **Gate.** Actual source comparison and C++ state/geometry assertions must pass before advancing.

Rendering tooling note: no system browser is present. `@sparticuz/chromium` + `puppeteer-core` was installed
from npm and works with local NSS/NSPR stubs under `/tmp/nssstub`; the self-contained `index.html` renders at
1840×980. If this fallback becomes unavailable, the batch is **blocked** and reported, never silently skipped.

---

## 6. Build / validation harness

| Need | Action |
| :--- | :--- |
| `cmake` / `ninja` | `pip3 install cmake ninja` (pypi allowed) |
| Third-party deps | `python3 Automation/PrepareDependencies.py` (SHA-256 verified fetch) |
| ImGui patches | `Automation/ApplyImGuiPatches.py` (PatchA–PatchH, `ImDrawIdx=unsigned int`) |
| Configure | `cmake -S . -B build/Development -DFRONTIER_PROFILE=Editor -DBUILD_TESTING=ON` |
| Build | `cmake --build build/Development --target EditorDockParityValidation WorkspacePanesValidation DockingValidation LifecycleValidation -j2` |
| Capture | headless software rasterizer, `--frames=4 --capture-png=Exhibits/Images/...` |
| Gates | `ctest --test-dir build/Development --output-on-failure`, `git diff --check` |

---

## 7. Risks

| Risk | Mitigation |
| :--- | :--- |
| Updated reference has WebGL-heavy startup and slow screenshots | Use DOM measurement, suppress/limit renderer work in a test-only browser profile if safe, and retain pixel captures; never fall back silently to the stale source |
| Full-engine build cost in sandbox | Restrict to editor profile + the four validation targets; no Shipping build |
| No browser for step 1 | Fallback chain in §5; escalate as blocked rather than skip |
| Scope creep into Render Settings | Explicit exclusion in every batch table |
| Shared-component regressions | Reuse-only rule (CLAUDE.md §2.9); run all four validation targets each batch |
| Theme drift | Tokens centralised in Batch 0; B2/B3 is a one-line rebaseline |

---

## 8. Decisions and QC ledger

### Confirmed user decisions (2026-12-01; updated after source correction)

- **D1 / source:** current ProjectZeroEditor branch head `bb4242b3d773570d5f1246f361c5acb59e05c450` is the ground truth. This supersedes A1 blueprint-first.
- **D2 / theme:** B1 keep Frontier theme values; port source-defined roles and geometry.
- **D3 / branch:** C2 changed-files-only.
- **D4 / order:** E1 bottom-up batches.
- **Batch 1 layout:** prior 44px mock was based on a stale source and is superseded. Actual latest source uses `.vp-doc-bar` min-height 58px (60.44px at measured 1840×980 responsive state), with an eyebrow + level switcher on the left and cached/workspace status + text-only Edit/Sim/Play mode controls on the right.
- **QC baseline:** render and compare against actual HTML from `bb4242b`, including functional states. Do not use synthetic cards.

### Batch 0 — complete

- Workspace table + dock/popup primitives and role tokens implemented.
- `EditorDockParityValidation` checks all five workspace tables, per-workspace state, glyph paths, blueprint token samples, and dock geometry.
- Fixture: `Exhibits/Images/EditorDockParity/00-Batch0-DockFixture.png` (generated by the exhibit; ignored output).

### Batch 1 — redo required (previous implementation superseded)

- The previous commit `6f60770` used an outdated reference and inserted an invented FPS / triangle telemetry caption plus a nonfunctional chevron. Do not treat that header as parity-complete.
- Latest source at `bb4242b` uses `.vp-doc-bar`: `STUDIO LOBBY · {LevelSummary}` eyebrow + actual `StudioLevels` title/picker; a cached/workspace status caption; and a text-only, 142×30px Edit/Sim/Play selector in the measured 1180px responsive viewport.
- Latest DOM measurements at 1840×980: viewport origin `(318,30)`, width `1180`; document bar `60.4375px`; tools capsule `(330,90.4375)`, `1156×48px`, width rule `calc(100% - 24px)`, top/bottom margins `0 12px 8px` at the `max-width:1180px` container query; mode capsule `142×30px`.
- Actual reference is served at `http://127.0.0.1:8093/index.html`; current screenshot attempt timed out in Chromium due the live WebGL scene, but DOM measurements succeeded. A lighter screenshot path and test-only `jsdom` installation remain QC setup tasks.
- Correct the C++ header, replace obsolete 44px assertions with source-based geometry/content/state checks, and re-render before proceeding to Batch 2. Render Settings stay untouched.

### Verification ledger

- Legacy C++ regression run: `EditorDockParityValidation`, `WorkspacePanesValidation`, `DockingValidation`, and `LifecycleValidation` all pass cleanly. This proves no regression, not latest-source parity.
- Latest reference check: `CheckStudioLobby.mjs` passes **7/7** after installing only test dependency `jsdom` in the scratch reference checkout.
- Latest DOM survey: document header and capsule dimensions recorded above. Chromium screenshot timed out while the heavy WebGL scene was active; a renderer-light capture strategy is still needed to complete the mandatory pixel diff.
- Next: re-implement and validate Batch 1 against actual `bb4242b` HTML before starting Batch 2. Render Settings stay excluded.
