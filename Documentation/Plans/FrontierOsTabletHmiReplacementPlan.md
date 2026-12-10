# Frontier OS Tablet HMI Replacement Plan

> **TL;DR**: Replace Surface 3's C++ `CenterConsoleHmiEncoder` (4,278 lines, 14 pages, 1280×720, `96 B` SDF primitives) with a **native port of Frontier OS 3.7.2** (`Experimental/FrontierOS/`, 26,161 JS/CSS lines, 19 packages, 1920×1080). Build it **beside** the old encoder as `FrontierOsTabletEncoder`, selected by a `HmiTabletInterfaceFamily` switch, so nothing is deleted before parity is measured. Layout is **machine-compiled from the live HTML** (headless Chromium → `*.HmiLayout`) rather than transcribed by eye. The old OS stays the default until every screen passes the capture gate; every app wave is independently revertible.

**Status**: Plan for approval (`2026-12-10`) · **Reference frozen at** `egoistm1inbox/Frontier@fbdd4cd` (`arena/5d73d190-frontier`) · **Synced into** `Experimental/FrontierOS/`

---

## 0. What "replace" means here

| Scope | Decision |
| :--- | :--- |
| **In scope** | Surface 3 — centre-console tablet: its C++ encoder, its `.slang` primitive stream, its HTML mirror (`TabletHmi.html` + `Workbench/Units/CenterConsoleHmiEncoder.js`), its 14 pages, its touch commands and persisted state. |
| **Out of scope (unchanged)** | Surface 1 windshield HUD, Surface 2 cluster rendering, world renderer, GI/SDF, `VulkanWorldRenderSequence`. The new **Cockpit** app only selects cluster designs that `InstrumentClusterEncoder` already renders. |
| **Devices** | The runtime is built per display, so a second passenger tablet later gets its own `FrontierOsTabletEncoder` instance and its own app state. Surface 3 is display 0. |
| **Not silently dropped** | Old capabilities with no Frontier OS equivalent are listed in §5.3 and are your decision, not an assumption. |

---

## 1. Verified current state

### 1.1 The old tablet OS (C++ + HTML mirror)

| Unit | Size / behaviour |
| :--- | :--- |
| `Engine/Components/Instrumentation/CenterConsoleHmiEncoder.cpp` | **4,278 lines**; 14 pages (`RouteNavigation`, `VehicleDynamics`, `CabinClimate`, `CameraTelemetry`, `MediaAcoustics`, `AppLauncherHome`, `VehicleCustomizerApp`, `EditorialFeedApp`, `ApplicationMarketApp`, `ArcadeRacerApp`, `AppearanceThemeApp`, `TelemetryStorageApp`, `RecentAppsOverview`, `MessagingChatApp`). |
| `GraphicalInterfaceWidgets.{h,cpp}` | **543 + 3,600 lines** of Material 3 / Android 14 widget primitives (`SurfaceContainer`, `CommandCapsule`, `FilterChip`, `ToggleSwitch`, `ContinuousSlider`, `SearchFieldCapsule`, `TopStatusHeaderBar`, `BottomNavigationDockBar`, `SquircleApplicationIcon`, vehicle/cabin illustrations). |
| `Engine/Shaders/Instrumentation/InstrumentPrimitiveRasterization.slang` | **1,960 lines**; 13 category codes; `96 B` instance (`6 × float4`); one instanced draw per surface. |
| `InstrumentPrimitiveBuffer` | `96 B` layout, scissor stack, procedural `512²` SDF typeface, runtime TrueType SDF loader (`1024²`). |
| Target | Surface 3, **1280×720**, 571 primitives/frame, **26.96 µs** CPU encode across all 3 surfaces, **80,736 B/tick** upload, **0** readbacks. |
| HTML mirror | `TabletHmi.html` + `Workbench/Units/CenterConsoleHmiEncoder.js` (**3,566 lines**), a JS clone of the same primitive encoder (not a DOM UI). |
| Touch | `ResolveTouchCommand(NormalizedU, NormalizedV)` over `TouchHitRegion` list + `CockpitSurfaceRegister` 3D ray–quad solver. |

### 1.2 The new Frontier OS (HTML reference, now in-tree)

| Dimension | Verified |
| :--- | :--- |
| Source | **26,161 lines** JS + CSS across **208 files**, 11 MB, in `Experimental/FrontierOS/`. |
| Structure | `src/os` 2,859 · `src/apps` 6,519 · `src/services` 2,874 · `src/gfx` 3,792 · vendored cluster encoder **6,122** · CSS **3,735**. |
| UI surface | **3,317** element constructions, **2,348** unique CSS classes, 1,977 `flex`, 150 `grid-template`, 672 `border-radius`, 253 `transform`, 127 `transition`, 46 `@keyframes`, 133 `box-shadow`, 21 `backdrop-filter`, 95 gradients. |
| Apps | **19 packages** (13 system, 2 installable, 4 paid games); 7 modules retired in the reference (`feed`, `navigation`, `gamecenter`, `audio`, `laptimer`, `calculator`, `notes`) but still present. |
| Design | v3.7.2 "Graphite": flat solid surfaces, 1px edges, 3 themes (Graphite / Black / Light), 7 accents, 8 solid wallpapers, Outfit variable font, round object icons. Stage **1920×1080**. |
| Port intent | **17 explicit `C++ port:` notes** in source; `src/os/ui.js` states each component maps to a C++ widget class; `src/gfx/cluster/vendor/` is the same instrument-cluster encoder as the engine, and `src/os/glyphs.js` is stroke-path-only "so they port to a C++ vector raster". |
| Platform calls to replace | `localStorage`, `indexedDB`, `window.FrontierOS`, `navigator.gpu`/WebGL2, `AudioContext`, `navigator.clipboard`, file pickers, `fetch`, iframes, Web Animations API. |

### 1.3 Why this is not a drop-in swap

| Difference | Old | New | Consequence |
| :--- | :--- | :--- | :--- |
| UI representation | `96 B` primitives → one GPU raster | DOM + CSS layout flow | Needs a layout step between HTML and primitives. |
| Target size | 1280×720 | 1920×1080 | Surface atlas + shader + touch mapping change. |
| Screen model | 14 fixed pages | window manager, back stack, recents, overlays, lock screen, shade, boot, screensaver | New shell runtime, not just 14 functions. |
| Content model | hard-coded strings/numbers | services with persisted state, package install/update, economy | New state + service layer. |
| Motion | `DampedScalarMotion` | 127 CSS transitions, 46 keyframes, Web Animations API, gesture-driven | New transition + gesture runtime. |
| Dynamic regions | immediate-mode primitives | live 3D vehicle, map, gallerys, canvas games, iframes | Offscreen render targets bound into the surface. |

---

## 2. Non-negotiable constraints this plan is designed around

1. **Exact 1:1 UI, zero simplification** (`CLAUDE.md` §2.1) — no invented layouts, no stubbed apps, no "close enough" panels.
2. **100% GPU overlays via `.slang`** (§2.2) — ImGui may not host the tablet; primitives stay on the GPU.
3. **Windows · Linux · Android · Headless** (§2.4) and **Editor · Development · Shipping** (§2.5).
4. **Zero GPU→CPU readback**, zero per-tick RGBA uploads — the reason the current HMI reaches 60–240 FPS.
5. **Reuse before creating** (§2.9) — extend `InstrumentPrimitiveBuffer`, `GraphicalInterfaceWidgets`, `ThemeRepository`, `TypographyRepository`, `VectorIconRepository`, `CockpitSurfaceRegister`.
6. **No `And` in identifiers or plan names; banned vocabulary enforced** (§2.8). The reference JS keeps its own names; only new `Engine/` code must comply.

---

## 3. The one architectural decision: how Frontier OS runs in the engine

| Option | What it means | 1:1 fidelity | Platform / perf | Effort | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Native primitive port + measured layout** | Port OS runtime to C++, compile HTML layout into `*.HmiLayout`, draw with `96 B` primitives | **Measured 1:1** (layout from browser, pixels diffed) | Every target, zero readback, 60 FPS | High, but bounded and staged | **Recommended** |
| B. Embed a browser (CEF / WebView2 / WebKitGTK / Android WebView) | Run the HTML unchanged, bind as a texture | Exact by definition | Adds a browser runtime; CPU readback or fragile zero-copy per OS; large Shipping binary; input/IME/version drift | Low first pixel, high long-term risk | **Rejected for Shipping** |
| C. Reskin the old OS | Restyle 14 old pages to look like Frontier OS | None — different IA, apps, motion | Cheap | Medium | **Rejected** (not the new OS) |
| D. Hybrid | B for dev preview, A for shipping | A | A | A + oracle | **This is the plan**: HTML stays the live oracle/preview; C++ is the product. |

**Why B is not the shortcut it looks like**: it breaks the zero-readback invariant on Linux/X11 in practice, adds a multi-hundred-MB dependency to a Shipping build that currently has no browser, and puts the UI outside the `.slang` primitive path the engine's whole HMI architecture was rebuilt around. It also cannot be validated headlessly the way every other `Exhibits/` unit is. If you want a stopgap demo running the HTML inside the engine, that is a **separate, explicitly temporary** branch of work — not this replacement.

---

## 4. Target architecture

### 4.1 Module tree (proposed, Frontier-compliant names)

```text
Engine/Hmi/FrontierOs/
├── Foundation/
│   ├── FrontierOsRuntime.{h,cpp}              // event register, storage, service register
│   ├── FrontierOsPersistentStorage.{h,cpp}    // frontier.os.* keys, migration, reset
│   ├── FrontierOsPackageRegister.{h,cpp}      // install / update / uninstall + progress
│   ├── FrontierOsThemeRegister.{h,cpp}        // 3 themes, 7 accents, tokens → CSS-equivalent
│   ├── FrontierOsTypographyRegister.{h,cpp}   // Outfit weights, scales, metrics
│   ├── FrontierOsIconRegister.{h,cpp}         // app icons + 24px line glyphs
│   ├── FrontierOsLayoutRegister.{h,cpp}       // *.HmiLayout load + variant select
│   ├── FrontierOsLayoutEntry.{h,cpp}          // box, style, text, clip, scroll, binding id
│   ├── FrontierOsTransitionRegister.{h,cpp}   // cubic-bezier, durations, reduced motion
│   ├── FrontierOsGestureRegister.{h,cpp}      // tap, long-press, drag, fling, swipe
│   ├── FrontierOsHitRegister.{h,cpp}          // derived from layout entries, z-ordered
│   └── FrontierOsSurfaceEncoder.{h,cpp}       // layout entries → InstrumentPrimitiveBuffer
├── Interface/
│   ├── FrontierOsInterfaceRegister.{h,cpp}
│   ├── FrontierOsStatusBar.{h,cpp}
│   ├── FrontierOsNavigationBar.{h,cpp}
│   ├── FrontierOsLauncher.{h,cpp}
│   ├── FrontierOsAppGrid.{h,cpp}
│   ├── FrontierOsWindowRegister.{h,cpp}       // create/resume/pause/destroy, back stack
│   ├── FrontierOsRecentsOverview.{h,cpp}
│   ├── FrontierOsNotificationRegister.{h,cpp}
│   ├── FrontierOsControlCentre.{h,cpp}
│   ├── FrontierOsLockScreen.{h,cpp}
│   ├── FrontierOsBootSequence.{h,cpp}
│   ├── FrontierOsScreenSaver.{h,cpp}
│   └── FrontierOsToastRegister.{h,cpp}
├── Activities/                                // one per app, lazy-registered
│   ├── TuneActivity · PaintActivity · LightingActivity · TelemetryActivity
│   ├── EnergyActivity · RadioActivity · GalleryActivity · MarketplaceActivity
│   ├── SettingsActivity · MessagesActivity · ExchangeActivity · WalletActivity
│   ├── ConnectActivity · MagazinesActivity · CockpitActivity · GamesActivity
│   └── (optional, §5.3) ClimateActivity · CameraActivity · NavigationActivity · MediaActivity
├── Targets/
│   ├── FrontierOsVehiclePreviewTarget.{h,cpp} // engine render → surface texture
│   ├── FrontierOsClusterPreviewTarget.{h,cpp} // ClusterRenderer slots
│   ├── FrontierOsNavigationTarget.{h,cpp}     // vector map render
│   ├── FrontierOsSceneTarget.{h,cpp}          // live scene wallpapers
│   └── FrontierOsImageRepository.{h,cpp}      // gallery / covers / stills
└── FrontierOsTabletEncoder.{h,cpp}            // same EncodeSurface contract as the old encoder
```

New automation, data, shaders and proofs:

```text
Automation/FrontierOs/CaptureReference.mjs      // headless Chromium, deterministic state
Automation/FrontierOs/CompileLayout.mjs         // DOM measurement → *.HmiLayout
Automation/FrontierOs/ExportIcons.mjs           // iconSets/glyphs → vector + RGBA sheets
Automation/FrontierOs/CompareSurfaces.py        // HTML .png vs C++ .png, per-region gate
EngineContent/Hmi/FrontierOs/Layout/*.HmiLayout
EngineContent/Hmi/FrontierOs/IconSheets/*.ImageSpace
EngineContent/Hmi/FrontierOs/Images/*.ImageSpace
EngineContent/FontsArchives/Outfit-{Light,Regular,Medium,SemiBold}.ttf
Engine/Shaders/Instrumentation/InstrumentBackdropBlurRasterization.slang   // new, scissored
Exhibits/FrontierOsSurfaceValidation.cpp
Exhibits/Images/FrontierOs/…
```

### 4.2 Frame data flow

```
VehicleInstrumentReading ─┐
FrontierOs services ──────┼─► Activity onTick/onIntent ─► bind layout entry slots
Input (touch/gesture) ────┘                                      │
                                                                 ▼
                    FrontierOsLayoutRegister (compiled tree + dynamic row templates)
                                                                 │
              ┌──────────────────────────────────────────────────┼───────────────────┐
              ▼                                                  ▼                   ▼
      FrontierOsHitRegister                          FrontierOsSurfaceEncoder   TransitionRegister
      (tap/long-press/scroll)                        (96 B primitives)          (opacity/transform)
                                                                 │
                                                                 ▼
                   InstrumentPrimitiveRasterization.slang  →  1920×1080 surface target
                                                                 │
                                          InstrumentBackdropBlurRasterization.slang (scissored)
                                                                 │
                                                                 ▼
                       CockpitSurfaceRasterization.slang (diegetic quad, unchanged model)
```

### 4.3 The key idea: compile layout instead of transcribing it

Hand-porting **2,348 CSS classes** by eye will drift on day one. Instead:

1. **Capture** every screen/state in headless Chromium at 1920×1080 with a frozen store and clock.
2. **Measure** each visible node: box, padding, radius, background, border, shadow, font family/size/weight/letter-spacing/line-height/colour, text, SVG path, image, overflow, transform, opacity, z-order.
3. **Classify** into the existing primitive vocabulary: rounded surface (Category 0), text run, stroke vector glyph (Category 5), image tile (new sub-rect category), divider, slider track/thumb, tick ring.
4. **Parameterise** dynamic boxes as named slots: `speed`, `rpm`, `charge`, `list.row`, `chat.bubble`, `value.<id>`, `visibility.<id>`.
5. **Emit** `*.HmiLayout` (tree + variants + row templates) and commit it. C++ never guesses a coordinate.
6. **Re-run** the compiler when the HTML changes; review the layout diff like code.

This is the same pattern the repository already uses for generated things (`BuildMarkdownViewer.py`, `PrepareFonts.py`, `StudioKit`). The compiler is **development tooling only** — not shipped, no browser in the engine.

**Runtime layout** still handles what cannot be frozen: text wrap/ellipsis, list virtualisation, scroll offsets, focus rings, keyboard/IME, transitions, and the discrete text-size/theme variants (below).

### 4.4 Variants (theme, accent, text size, icon shape)

- **Theme + accent**: tokens only — no layout recompile. `FrontierOsThemeRegister` emits the same token names as `src/css/os.css` (`--bg`, `--surface`, `--edge`, `--text`, `--sl-*`, `--r-*`) so HTML and C++ read one vocabulary.
- **Font scale / weight / icon size / icon shape**: recompile only the affected layout variants (the settings values are discrete). Commit one variant set per text scale, with a verification capture each.
- **Reduce motion**: `animations` (full/reduced/off) + `animScale 0.5–3` map to `TransitionRegister`; no layout change.

### 4.5 Rendering extensions to the existing primitive path

| Need | HTML evidence | Extension |
| :--- | :--- | :--- |
| 1px card edge + large radii | 672 `border-radius`, flat edge cards | Reuse Category 0 inner/outer pair; add `EdgeWidthPx` in `ShapeParameters1` if not present. |
| Soft shadows | 133 `box-shadow` | Analytic blurred rounded-box category (Gaussian falloff), no extra pass. |
| Gradients | 95 uses (covers, gauges, icons) | Linear/radial/conic fill mode using `PrimaryRgba` → `SecondaryRgba` + stops. |
| Backdrop blur | 21 `backdrop-filter`, 31 `blur` | New scissored two-pass `InstrumentBackdropBlurRasterization.slang` over the surface target (half-res + composite). |
| Images | gallery, covers, stills, scenes | New image sub-rect category sampling from `ImageRepository` textures (no readback). |
| Stroke vectors | 100+ 24px glyphs, icons | Category 5 Bezier path with variable stroke width; multi-colour icons baked to RGBA sheets by `ExportIcons.mjs`. |
| Clipping / scroll | 267 `overflow`, list screens | Existing scissor stack + scroll entry (offset, content height, momentum). |
| Opacity / transform | 253 transforms, press/scale animations | Per-entry opacity + 2D affine in `ShapeParameters` spare words. |

**Budget**: ≤ **2,000 primitives** and ≤ **60 µs** encode per surface (old: 571 / 27 µs), ≤ **250 KiB** upload per tick, 0 readbacks, 60 FPS on the reference GTX 1650 class.

### 4.6 Typography

- Outfit variable font (OFL, already in `Experimental/FrontierOS/src/fonts/`) → static instances **300/400/500/600** via `fontTools.varLib.instancer` inside `PrepareFonts.py`, pinned in `FontSources.json`.
- MSDF atlas per weight (`2048²`, R8), built offline, uploaded once; runtime true-type path retained for fallbacks.
- Text layout: measure, wrap, ellipsis, alignment, tabular numerals, letter-spacing — the new OS leans on **thin numerals and wide tracking**, so this must be exact.
- Other font choices in Settings (`System Sans`, `Rounded`, `Condensed`, `Geometric`, `Technical Mono`, `Serif`) map to pinned OFL families already largely present (`DM Sans`, `Nunito`, `Rajdhani`, `Poppins`, `JetBrains Mono`, `Source Serif`), each with an SDF atlas.

### 4.7 Input model

- `FrontierOsGestureRegister` recognises tap, long-press (icon menu / drag-reorder), drag, fling, swipe-up (grid), swipe-down (control centre), and edge-back, with the same pixel thresholds as the JS (`120 px` swipe, `160 px` unlock, `8 px` tap tolerance).
- Hit testing derives from the **same layout entries** that produce primitives — one source, so a drawn button is always a tappable button.
- Multi-touch pass-through to `Engine/Input/` for Android; text fields route to platform IME; desktop keeps hover/focus for development.
- `CockpitSurfaceRegister` ray–quad mapping is unchanged; only the surface's source resolution and UV scale change.

### 4.8 Persistence and services

- `FrontierOsPersistentStorage` uses the **same key names** (`frontier.os.settings`, `launcher.v4`, `packages`, `gallery.items`, `app.<id>.*`) so HTML state can be imported for parity runs.
- Engine-bound services: `vehicle` (telemetry/powertrain), `energy`, `lighting`, `clusters`, `nav`, `audio` → existing engine units.
- OS-simulated services ported 1:1: `wallet`, `market`, `finance`, `contacts`, `comms`, `people`, `feed`, `account`, `online`, `xsolla`, `magazines`.
- Network-dependent surfaces (Epic OAuth iframe, Xsolla Pay Station, Connect browser) get explicit offline states and an Android `Intent` hand-off; they are **not** faked in-engine.

### 4.9 Render targets

| Target | Replaces | Approach |
| :--- | :--- | :--- |
| **Vehicle preview** (Tune, Paint, Lighting, home/lock wallpaper) | `gfx/vehicleStage.js` + WebGPU car | Engine's own PBR render of `ControlVehicle` at matched framing/lighting; camera director ported; paint/lighting driven by the same state. Higher fidelity than the HTML preview, not a simplification. |
| **Cluster preview** (Cockpit) | vendored `clusterGL.js` | `InstrumentClusterEncoder` → offscreen `1280×480` target per slot; five designs already exist. |
| **Navigation** (if revived) | `gfx/mapView.js` canvas | Vector road render as primitives or a dedicated `.slang` raster; no canvas readback. |
| **Live scene wallpaper** | `services/scenes.js` iframe | Defer; use engine scene render or a static scene image in v1. |
| **Gallery / covers / stills** | `assets/gallery`, `assets/store`, `assets/clusters` | Convert to `.ImageSpace`, streamed through `ImageRepository`. |

### 4.10 Display and resolution

Raise Surface 3's target to **1920×1080** (16:9, same physical `0.37 m × 0.21 m` quad). At 1280×720 the new 14–16 px type shrinks to 9–11 px and stops matching the HTML. Cost is GPU-side only: the instrument atlas grows (GtG copies, no host upload), `CockpitSurfaceRasterization.slang` UV scale updates, `CockpitSurfaceRegister` physical size stays.

---

## 5. Screen replacement map

### 5.1 Old pages → Frontier OS destinations

| # | Old page | Frontier OS destination | Wave | Note |
| :--- | :--- | :--- | :---: | :--- |
| 1 | `AppLauncherHome` | Launcher (clock home) + App grid (search, long-press menu, drag reorder) | 2 | Grid stored under `launcher.v4`. |
| 2 | `RecentAppsOverview` | Window-manager recents (live cards, swipe-up close, Clear all) | 2 | |
| 3 | `RouteNavigation` | Nav service drives the status pill + control-centre card; **Navigation app is retired** in v3.7.2 but code exists | 3 | Decision D3. |
| 4 | `VehicleDynamics` | **Tune** (7 sections + Overview dyno) + **Telemetry** | 3 | Tune is the biggest activity. |
| 5 | `CabinClimate` | Control-centre vehicle summary; **no climate app** | 3 | Decision D1. |
| 6 | `CameraTelemetry` | **No equivalent** | — | Decision D2 (engine camera target exists). |
| 7 | `MediaAcoustics` | **Audio app retired**; Team Radio is voice comms | — | Decision D4. |
| 8 | `VehicleCustomizerApp` | **Lighting** (exterior + interior) + Tune suspension; seating has no equivalent | 3 | Decision D5. |
| 9 | `EditorialFeedApp` | Feed retired; **Magazines** is the reading experience | 3 | |
| 10 | `ApplicationMarketApp` | **Marketplace** (games, magazines, themes, liveries, clusters) | 3 | |
| 11 | `ArcadeRacerApp` | **Games** (Neon Drift, Lane Rush, Brick Breaker, 2048) | 4 | |
| 12 | `AppearanceThemeApp` | **Settings → Wallpaper & style** + Marketplace themes + Cockpit | 3 | |
| 13 | `TelemetryStorageApp` | **No Files app**; Gallery + Marketplace Library | — | |
| 14 | `MessagingChatApp` | **Messages** | 3 | |

### 5.2 New capabilities that arrive with Frontier OS

Paint (skins, liveries, race numbers), Energy (powertrain/fuel/charge), Wallet, Exchange (6 currencies), Connect (lobbies), Cockpit (5 cluster designs), Magazines, notification shade + DND, lock screen, boot sequence, screensaver, package install/update, themes, vehicle wallpaper, app permissions.

### 5.3 Capability gaps you must rule on

| ID | Gap | Options | Recommended |
| :--- | :--- | :--- | :--- |
| D1 | Climate control (dual zone, seat heat, fan, HUD setup) | (a) port a `ClimateActivity` using existing widgets; (b) control-centre summary only | **(a)** — the vehicle still needs it. |
| D2 | Rear/surround camera view + guidelines | (a) `CameraActivity` bound to the engine camera target; (b) keep an engine-owned overlay | **(a)** |
| D3 | Navigation UI | (a) revive `NavigationActivity` (251-line JS exists); (b) pill/card only | **(a)** if routing stays a product feature. |
| D4 | Media / music playback | (a) revive `MediaActivity`; (b) Team Radio only | your call — the old OS had it. |
| D5 | Feed, Files, seating layout | drop, or port | **drop** unless used. |
| D6 | Live scene wallpapers (iframe) | (a) defer to v2; (b) engine scene render | **(a)** |

---

## 6. Delivery phases and exit gates

| Phase | Work | Exit gate | Rollback |
| :---: | :--- | :--- | :--- |
| **0. Reference freeze** | Land `Experimental/FrontierOS/` (done); add `CaptureReference.mjs`; capture every screen/state/tab at 1920×1080; generate `FrontierOsScreenIndex.md`; freeze `fbdd4cd`. | Capture set committed; every screen reachable by a named state; reproducible hashes. | None needed (no engine code). |
| **1. Foundation** | `FrontierOsRuntime`, storage, packages, themes, typography, icons, layout register, transitions, gestures, hit register, surface encoder; primitive/shader extensions; 1920×1080 surface; blur pass. | Foundation validation `.png`s; ≤ 60 µs encode; 0 readbacks; old HMI byte-identical. | New module is unlinked by default. |
| **2. Interface** | Launcher, clock home, app grid, status/nav bars, recents, notifications, control centre, lock, boot, screensaver, toasts; `HmiTabletInterfaceFamily` switch. | Side-by-side captures of every interface state; touch map 1:1; switch reverts to old OS in one line. | Set family back to `Legacy`. |
| **3. Activities — wave 1** (no 3D) | Settings, Gallery, Messages, Exchange, Wallet, Marketplace, Magazines, Radio, Energy, Telemetry. | Per-screen parity gate (§7.2) + interaction scripts. | Per-activity registration flag. |
| **4. Activities — wave 2** (3D/vector) | Tune, Paint, Lighting, Cockpit, Navigation/Climate/Camera if approved. | Vehicle/cluster target composition, camera framing, no readback, 60 FPS. | Disable target, show static fallback only with explicit notice (never silently). |
| **5. Activities — wave 3** (games) | Neon Drift, Lane Rush, Brick Breaker, 2048. | Deterministic input replay matches HTML outcomes. | Games remain uninstalled by default. |
| **6. Cutover** | Default family → `FrontierOs`; delete old pages, old `TabletHmi.html`, old Workbench encoder, old touch commands; update docs/tests. | Full CTest green; all captures green; one release with `Legacy` still buildable. | Restore family default + revert the retirement commit. |

**Rules that prevent the classic mess**

- The old encoder is **never edited** to "make room" during phases 1–5. New code compiles beside it.
- An app ships only when **all** its states pass; half-ported screens stay unregistered.
- The reference is **frozen**; OS updates are a deliberate re-baseline (recapture + recompile), not silent drift.
- Every phase ends with a commit + push of a working tree, per §2.0.

---

## 7. Verification

### 7.1 Reference capture

`CaptureReference.mjs` runs headless Chromium against `Experimental/FrontierOS`, with:
- `?reset&nolock` and a seeded `localStorage`,
- a frozen clock and fixed telemetry (`window.FrontierOS.services.vehicle` overridden),
- animations off (`animations: 'off'`), brightness 1, device scale 1, 1920×1080,
- a scripted walk of every app tab, sheet, drawer, scroll depth and selection state.

> **Environment note**: this sandbox has no Chromium binary and the browser-download hosts are outside its allowlist, so the capture job runs on the workstation/CI. Until then the reference is live at `:8125` (`Experimental/FrontierOS`, `python3 tools/serve.py`). This is a tooling limitation, not a claim that proofs cannot be produced.

### 7.2 Parity gate per screen

| Check | Threshold |
| :--- | :--- |
| Box geometry (x, y, w, h, radii) | **0 px** deviation |
| Strings, icon ids, z-order | **exact** |
| Token colours | ΔE2000 ≤ 1.5 |
| Type size/weight/tracking | exact metrics from the same font |
| Pixel diff, static chrome | **SSIM ≥ 0.99**, RMSE ≤ 1% |
| Pixel diff, image/gradient/blur regions | RMSE ≤ 3%, masked per region |
| Shape/edge/silhouette | no visible shift at 100% zoom |

`CompareSurfaces.py` writes a side-by-side, a diff heat map and a per-region table into `Exhibits/Images/FrontierOs/<screen>/`, which is the proof attached to each wave.

### 7.3 Behaviour gate

- Tap coordinates are sampled from the HTML (`document.elementFromPoint`) and replayed into `ResolveTouchCommand`; both must return the same command.
- Scripted flows: install → launch → back → recents → home; unlock; shade drag; long-press → menu → reorder; purchase → refund; theme switch; text-size switch; unit switch; factory reset.
- Persistence round-trip: HTML state JSON imported → C++ → exported, key-for-key equal.

### 7.4 Performance gate

`Exhibits/FrontierOsSurfaceValidation.cpp` renders 1,000 simulated ticks and reports: encode time, primitive count, upload bytes, peak VRAM, atlas size, transition cost, and a `.png` of the final frame. Budgets in §4.5. 60 FPS on GTX 1650 class at 1920×1080.

### 7.5 Platform gate

Windows (Win32), Linux (X11 + Wayland), Android (NDK/ARM64), Headless (`PlatformWindowStub`); touch + IME on Android; no OS headers outside the platform units; three build profiles.

### 7.6 Regression gate

Surface 1 HUD and Surface 2 cluster validation `.png`s must remain **bit-identical**; `ctest` green; no edits under `Engine/GeometricRaster/GlobalIllumination/`.

---

## 8. Cutover and rollback

- Switch lives in `HmiInteractiveConfiguration` (`HmiTabletInterfaceFamily::Legacy | FrontierOs`) with a CLI/env override for validation.
- Default stays `Legacy` through phase 5. Cutover is one commit that flips the default **and** updates the proof sheet.
- `Legacy` remains buildable for one release behind a CMake option; then the old encoder, its JS mirror, `TabletHmi.html`, the old Workbench runtime and the old `HmiTouchCommand` range are deleted in a dedicated commit.
- Retirement commit is isolated, so reverting it restores the old OS without touching the new runtime.

---

## 9. Risks

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| CSS features with no primitive equivalent (blur, complex shadows, masks) | Parity failure | Measure early in phase 1; add blur/shadow categories; pre-bake icon complexity; flag anything not expressible before starting the affected app. |
| Text metrics drift (variable font, wrapping, thin numerals) | Visible 1:1 failure | Same font files, offline instancing, measured line boxes, glyph-level diff. |
| Layout compiler becomes a second product | Maintenance drag | Constrain it to the OS subset; commit outputs; review diffs; hand-author only via the same format. |
| 3D preview framing differs from HTML | "Wrong car" | Camera director ported shot-for-shot; same paint/light state; side-by-side captures. |
| Scope creep across 19 packages | Never ships | Wave registration + per-activity flags; v1 scope decision (§11). |
| Network apps (Epic, Xsolla, Connect) | Broken/deceptive UI | Explicit offline states, Android intent hand-off, no fake success. |
| Android IME and multi-touch | Input bugs | Platform input layer first, scripted touch validation. |
| Garage/gallery images licensing | Shipping blocker | Audit every `assets/` image before release; replace unknowns. |
| Binary/asset growth | Shipping size | Image sheets in `.ImageSpace`, MSDF atlases, streamed gallery. |
| Reference drift | Endless rework | Frozen reference + re-baseline procedure. |

---

## 10. Naming and governance

- The imported HTML keeps its original names (external reference, unmodified) — including `src/os/system.js`, `store.js`, `wm.js`.
- Everything new in `Engine/` follows `BannedWordsVocabulary.md`: no `System`, `Manager`, `Service`, `Module`, `Config`, `Store`, `Card`, `Map`, `Stage`, `Shell`, `Menu`, `Item`, `Node`, `Tree`, `Graph`, `Bridge`, `Cache`, `Asset`, `Catalog`, `Script`, `Manifest`, `Snapshot`, `Hub`; no conjunction `And`; `Configuration` never abbreviated.
- Widget reuse first: `SurfaceContainer`, `CommandCapsule`, `ToggleSwitch`, `ContinuousSlider`, `SearchFieldCapsule`, `TopStatusHeaderBar`, `BottomNavigationDockBar`, `SquircleApplicationIcon`, `ThemeRepository`, `TypographyRepository`, `VectorIconRepository`.

---

## 11. Decisions I need from you

| ID | Question | Default if you say nothing |
| :--- | :--- | :--- |
| **A** | Approve the native port (§3 option A) rather than an embedded browser? | Native port; HTML stays the oracle. |
| **B** | Surface 3 target at **1920×1080**? | Yes. |
| **C** | Port **Climate** (D1) + **Camera** (D2)? | Both, as `ClimateActivity` / `CameraActivity`. |
| **D** | Revive **Navigation** (D3) and **Media** (D4)? | Navigation yes if routing is shipping; Media no. |
| **E** | v1 scope: **shell + 10 apps** (Settings, Gallery, Messages, Exchange, Wallet, Marketplace, Radio, Energy, Telemetry, Cockpit) or **all 19**? | Shell + 10, then waves 2–3. |
| **F** | Games in v1? | No — after vehicles apps. |

---

## 12. First working steps after approval

1. `CaptureReference.mjs` + screen index; commit the 1920×1080 capture set.
2. `CompileLayout.mjs`; compile **one** screen (Settings → Display) end-to-end and diff it.
3. Foundation headers + `FrontierOsSurfaceEncoder`; render the compiled screen through `InstrumentPrimitiveRasterization.slang`; produce the first C++ `.png`.
4. Shader/primitive extensions the first screen proved necessary (edge, shadow, gradient, image tile).
5. Typography: Outfit static instances + MSDF atlas + measured text layout.
6. `FrontierOsRuntime` + storage + theme/icon registers.
7. Interface shell: status bar, nav bar, launcher, app grid.
8. `HmiTabletInterfaceFamily` switch + surface at 1920×1080 + atlas update.
9. Settings activity full parity (it exercises nearly every widget).
10. Gate review, then wave 1.

---

*Synced reference: `Experimental/FrontierOS/` · live at `:8125` · old HMI untouched · no engine code changed by this plan.*
