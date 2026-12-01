# Experimental Editor Workspace UI 1:1 Parity Port — Plan

> **Status:** In progress — Batches 0 and 1 implemented; Batch 0/1 QC gates pass.
> **Prepared:** 2026-12-01 · Arena session branch `arena/a9d84c63-frontier`
> **Target application:** native **Frontier Editor** (`Frontier::Lifecycle::LaunchDesktopWorkspace`, `OpenWorldEditor = true`)
> **Latest QC:** `EditorDockParityValidation`, `WorkspacePanesValidation`, `DockingValidation`, and `LifecycleValidation` pass; details in §8.

---

## TL;DR

1. The native Frontier Editor viewport chrome is a faithful port of the **old** `Experimental/ProjectZeroEditor`
   markup (heading row + action row + footer). The design target is the **refined** workspace/toolbar design
   described in the task blueprint (Band 1 document header + Band 2 floating dock capsule + 5 data-driven
   workspaces). That is the gap to close.
2. Work proceeds in **batches**. Each batch: render the HTML reference → port to C++ → render C++ → numeric
   pixel diff → only then move on. Render Settings stay untouched.
3. **Blocker to confirm:** the refined reference source (`Editor.jsx` / `Editor.css` with `.vp-tools-bar`,
   `.vp-tool-group-sep`, `.vp-utility-well`) is **not present** on the referenced branch
   `eosclient0005-crypto/Frontier-@arena/1552dd30-frontier` (its tip is `a0ff5faa39`, the pre-refinement
   editor). See decision **D1**.

---

## D1 — Which HTML revision is the ground truth?

| Option | Reference | Pros | Cons | Rating |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | Blueprint + commit description in the task brief | Immediately available; precise tokens, geometry, class names, tool tables | Not the literal source; risk of drift on fine detail | ⭐⭐⭐⭐ |
| **A2** | `eosclient0005-crypto/Frontier-@arena/1552dd30-frontier` `Experimental/ProjectZeroEditor/` | Real source, already vendored in the C++ repo | **Pre-refinement** — no `.vp-tools-bar`, no workspaces, no `.vp-utility-well`; contradicts the brief | ⭐⭐ |
| **A3** | User supplies the exact ref (commit sha / branch / patch) that contains the refined editor | Exact 1:1 source, removes all ambiguity | Requires user action | ⭐⭐⭐⭐⭐ |

**Decision (2026-12-01):** user selected **A1** (blueprint-first). The user also selected existing-HTML-only
comparison: use the pre-refinement HTML only for regions and controls that actually exist there; assert blueprint-only
tokens and geometry numerically. Do not fabricate a replacement HTML reference card. Every ported region records
`Reference = blueprint §X` so an A3 rebaseline remains mechanical.

**Evidence for the blocker** (reproduced, not asserted):

| Check | Result |
| :--- | :--- |
| `grep -r "vp-tools-bar\|vp-utility-well\|vp-tool-group-sep"` over `eosclient0004/Frontier@arena/f4720d88-frontier` | only `Experimental/TextureStudio/*` (unrelated paint studio) |
| `Experimental/ProjectZeroEditor/Editor.css` on `arena/f4720d88-frontier` | `0` hits |
| `Experimental/ProjectZeroEditor/Editor.css` on `arena/1552dd30-frontier` (HTML repo) | `0` hits |
| `Experimental/ProjectZeroEditor/` diff between the two repos | **identical** |
| GitHub commit search `"Refined the UI design of the viewport toolbar"` | no match |
| All 11 branches of `eosclient0004/Frontier`, all 15 of `eosclient0005-crypto/Frontier-`, 100 of `eosclient0001-rgb/Frontier` | no `vp-utility-well` |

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
| Reference repo | `eosclient0005-crypto/Frontier-` @ `arena/1552dd30-frontier` (pre-refinement; see D1) |
| Reference folder | `Experimental/ProjectZeroEditor/` (`Editor.jsx` 2430 ln, `Editor.css` 3028 ln, plus panel modules) |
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
| G1 | Band 1 header | `Scene` + folder icon + `N constructed` + gold **PREVIEW** tag; right = `ExecutionModeStrip` | Single 44px row: left `STUDIO LOBBY · N OBJECTS` + `Showcase Lobby ▾`; right live FPS / triangle telemetry + `Edit \| Sim \| Play` | layout, telemetry, lobby picker |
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

Items G12–G14 are already ported from the pre-refinement reference; they are **verified, not rewritten**,
unless the refined reference proves otherwise.

---

## 4. Batch plan

| Batch | Scope | New / changed units | Exit criterion |
| :---: | :--- | :--- | :--- |
| **0** | Foundations | `WorkspaceSurfaceColors` role tokens; `WorkspaceSpec` registry (`Engine/Workspaces/EditorWorkspaceSpec.{h,cpp}`); `ToolbarState` (per-workspace maps); shared `ToolCircle` / `DockCapsule` / `UtilityWell` / `WorkspacePopover` primitives | Token fixture render matches blueprint §2 numerically; spec table unit-checked |
| **1** | Band 1 header | `ViewportPanel::Render` header block and telemetry labels | 44px geometry assertions pass; shared existing-HTML mode strip is measured; unavailable triangle count is displayed as an em dash rather than invented |
| **2** | Band 2 top dock (Object) | capsule surface, tool circles + dividers, option pill, debug pill, Done, projection pill, utility well | Object-workspace strip pixel match |
| **3** | Workspaces Mesh/UV/Paint/Terrain | spec rows, per-workspace memory, `Alt+1..5`, RunMode gating | all 5 strips render from one generic renderer; state persists across switches |
| **4** | Bottom dock | glass capsule, footer alignment, popover flip | bottom-dock capture matches |
| **5** | Parity sweep | Outliner heading/footer, Inspector heading/cards vs reference | card-region diffs ≤ tolerance |
| **6** | Regression | `WorkspacePanesValidation`, `DockingValidation`, `LifecycleValidation`, `git diff --check` | green; proof sheet updated |

Render Settings are excluded from every batch.

---

## 5. Quality-control loop (per batch, mandatory)

1. **Render HTML first.** Serve `Experimental/ProjectZeroEditor/` on `0.0.0.0:8092`
   (`python3 Experimental/ProjectZeroEditor/Serve.py`) and capture at 1840×980. Use only actual regions in
   that pre-refinement source. Do not create synthetic HTML cards.
2. **Port** only after the HTML capture and DOM measurements exist.
3. **Render C++.** Build the editor profile and capture the corresponding native region with the software
   rasterizer at the same canvas size.
4. **Compare numerically.** Pixel metrics apply only to semantically shared existing-HTML controls. For
   blueprint-only layout, state, or tokens, assert exact dimensions/roles in the C++ fixture; record source
   gaps rather than claiming a pixel match. Font raster tolerances are bounded.
5. **Gate.** Shared-region measurements and blueprint assertions must pass before advancing.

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
| Refined reference source unavailable (D1) | Blueprint-first port with per-region `Reference =` tags; rebaseline on A3 |
| Full-engine build cost in sandbox | Restrict to editor profile + the four validation targets; no Shipping build |
| No browser for step 1 | Fallback chain in §5; escalate as blocked rather than skip |
| Scope creep into Render Settings | Explicit exclusion in every batch table |
| Shared-component regressions | Reuse-only rule (CLAUDE.md §2.9); run all four validation targets each batch |
| Theme drift | Tokens centralised in Batch 0; B2/B3 is a one-line rebaseline |

---

## 8. Decisions and QC ledger

### Confirmed user decisions (2026-12-01)

- **D1 / source:** A1 blueprint-first.
- **D2 / theme:** B1 keep Frontier theme values; port accent roles.
- **D3 / branch:** C2 changed-files-only.
- **D4 / order:** E1 bottom-up batches.
- **Batch 1 header:** one 44px row; left identity and document picker, right telemetry and Edit / Simulate / Play.
- **QC baseline:** existing HTML only; blueprint-only regions use exact token/geometry assertions. No synthetic HTML cards.

### Batch 0 — complete

- Workspace table + dock/popup primitives and role tokens implemented.
- `EditorDockParityValidation` checks all five workspace tables, per-workspace state, glyph paths, blueprint token samples, and dock geometry.
- Fixture: `Exhibits/Images/EditorDockParity/00-Batch0-DockFixture.png` (generated by the exhibit; ignored output).

### Batch 1 — complete

- Replaced the old `Scene` / folder / `PREVIEW` header with one row: `STUDIO LOBBY · N OBJECTS`, the configured document title (`Showcase Lobby` fallback) with a visual picker chevron, live FPS when timing is available, explicit `— TRIS` when triangle telemetry is unavailable, and the existing Edit / Simulate / Play control.
- Header separator moved to y=44; the existing second toolbar row remains otherwise untouched. Render Settings were not edited.
- **Open functional gaps:** the chevron does not yet open a lobby selector; triangle telemetry has no provider in the current viewport API. Neither is fabricated. Resolve when the scene-variant selection contract and renderer triangle-count source are available.
- Added C++ capture `01-Batch1-ViewportHeader.png` and a numeric assertion for the 44px header boundary.
- Existing HTML baseline captured at 1840×980 before porting (`/tmp/htmlrender/pz-01-overview.png`). DOM measurement of the pre-refinement source: `.viewport-heading-row` is 51px high; `.viewport-modes` is 96×33px in its 236px-wide responsive viewport container. `.vp-head` / `.vp-menus` do not exist in this source. The 7px header-height difference is intentional per the user's 44px blueprint choice; the HTML does not contain the new lobby picker or telemetry arrangement, so no false full-region pixel-match claim is made.

### Verification run

- Build: `EditorDockParityValidation`, `WorkspacePanesValidation`, `DockingValidation`, `LifecycleValidation` — clean, no compiler warnings in the final run.
- Execute: all four validation programs passed.
- Next: Batch 2 Object dock, with the same existing-HTML-only comparison policy. Render settings remain excluded.
