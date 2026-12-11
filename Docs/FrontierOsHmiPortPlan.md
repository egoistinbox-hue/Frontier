# FrontierOS 1:1 C++20 + `.slang` HMI Replacement Plan

**Reference Source:** `https://github.com/egoistm1inbox/Frontier/tree/arena/5d73d190-frontier`  
**Target:** Replace the diverged Android 14 / Material You HMI (`CenterConsoleHmiEncoder`) in `Engine/Components/Instrumentation/` and `Projects/AutoSpace/Source/Cockpit/` with a **1:1 C++20 + `.slang` port of Frontier OS 3.7.2 (Graphite)**.

---

## Mandatory Visual 1:1 Check Gate (Non-Bypassable)

Code-only parity checks are explicitly prohibited as proof of completion. Every phase must pass visual pixel + perceptual comparison between **HTML Reference (`arena/5d73d190-frontier`)** and **C++ `.slang` Output**:

1. **Ground-Truth Reference Capture (`Saved/VisualGate/Reference/`):**
   - Serve `arena/5d73d190-frontier` locally and render `index.html`, `screensavers/index.html`, and `lobby/index.html` in headless Chromium/Playwright at `1920×1080` (and scaled `1280×720`) with deterministic time/telemetry/seed.
   - Capture every boot, lock, home, drawer, shade, status pill, nav bar, recents overview, dialog/menu/HUD, theme/accent, app/sub-tab, and all 8 screensavers.
2. **Pre-Replacement Baseline (`Saved/VisualGate/BeforeCpp/`):**
   - Capture the existing C++ HMI output before replacement for before/after verification.
3. **C++ Visual Dump Harness (`Saved/VisualGate/AfterCpp/`):**
   - Build a headless C++ dump binary/flag (`--dump-frontier-os-screens=<dir>`) executing `FrontierOsHmiEncoder` + `.slang` shaders (and exact-parity `InstrumentPrimitiveSoftwareRasterizer` when running headless without a Vulkan swapchain).
4. **Automated & Visual Diff Gate (`Tools/VerifyFrontierOsVisualParity.py`):**
   - Computes per-screen SSIM, RMSE, regional layout IoU, and Delta-E.
   - Emits 3-panel inspection PNGs (`diff_<screen_id>.png`: HTML Reference | C++ Render | 4× Amplified Diff).
   - Every `diff_<screen_id>.png` must be visually inspected; any structural, typographic, colour, icon, layout, or shader divergence triggers a **Fix → Re-render → Re-compare** loop before advancing.

---

## Phases

### Phase 0 — Visual 1:1 Check Gate Infrastructure
- Write `Tools/CaptureFrontierOsReference.mjs` (or `.py`), `Tools/VerifyFrontierOsVisualParity.py`, and the C++ headless dump harness (`FrontierOsVisualDump`).
- Capture the complete HTML Reference matrix (`ref_*.png`) and the Before-Replacement C++ baseline (`before_*.png`).

### Phase 1 — `.slang` Shaders, Typography (`Outfit` & `Inter`), & Assets
- Extend `Engine/Shaders/Instrumentation/InstrumentPrimitiveRasterization.slang` + `InstrumentPrimitiveSoftwareRasterizer.cpp` parity for FrontierOS primitives (multi-stop card borders/shadows, dashed polylines, clipped texture/sub-viewport slots, radial/linear glows).
- Port GPU shaders 1:1 to `.slang` (compiled via `CMakeLists.txt`):
  - `Engine/Shaders/Instrumentation/FrontierOsWallpaper.slang` (`WALL_WGSL`: 5 live wallpaper modes)
  - `Engine/Shaders/Instrumentation/FrontierOsVehicleStage.slang` (`CAR_WGSL`: `fsSolid`, `fsGhost`, `fsXray`, `fsLine` + `lightFX` + ground turntable)
  - `Engine/Shaders/Instrumentation/FrontierOsScreensaver.slang` (`screensavers/index.html` GLSL `PRE` + 8 capsule/background scenes)
  - `Engine/Shaders/MaterialSpace/DynamicMaskSeam.slang` (`EvaluateSweepTransitionMaskGpu` for Cockpit hex-seam transition)
- Stage `Outfit` & `Inter` fonts + `assets/{clusters,gallery,scenes,store,icons,wallpaper}` into `Projects/AutoSpace/Content/FrontierOS/`.
- **Gate 1:** Visually verify `Outfit` SDF/MSDF text, 5 wallpaper modes, 4 vehicle shading modes, and hex-seam transition.

### Phase 2 — FrontierOS Kernel, Shell, Menus, Overlays, & Themes
- Implement `Engine/Components/Instrumentation/FrontierOs/` replacing `CenterConsoleHmiEncoder`:
  - `FrontierOsSystem`, `FrontierOsSettings`, `FrontierOsPackages`, `FrontierOsThemes` (`Graphite`/`Black`/`Light`, 7 accents, 7 font stacks, 5 icon shapes, 8 wallpapers).
  - Boot Splash (`#boot`), Lock Screen (`#lock`), Status Bar (`#statusbar` `56px` + dynamic pills), Notification Shade & 12 Quick Settings Tiles (`#shade`), Home Screen (`#home`), App Grid (`#drawer` + search + context menu + reorder), Navigation Bar (`#navbar` `88px` + PTT + Volume capsule), Window Manager & Recents Overview (`#layer`, `#ov-ui`), Overlays (`#headsup`, dialogs, menus, bottom sheets, `vol-hud`), Vector Icons (`appIcons.js`, `glyphs.js`), and Infographics (`infographics.js`).
- **Gate 2:** Visually verify every shell screen, menu, overlay, and theme variant against HTML Reference PNGs.

### Phase 3 — All FrontierOS Applications
- Port all 19 catalog apps + 7 extra `src/apps/` apps 1:1:
  - Vehicle/Cockpit: `Tune` (8 tabs), `Paint` (5 zones + finishes + liveries + garage), `Lighting` (night preview + exterior/interior controls), `Cockpit` (5 cluster designs + hex transition + display tab), `Energy` (4 powertrains + digital gauges + Voltcoin charge), `Telemetry` (4-corner tyres + G-G + inclinometers + heading tape).
  - System/Media/Social/Commerce: `Marketplace` (all tabs + purchase/install), `Settings` (all 12 pages), `Gallery`, `Messages`, `Team Radio`, `Connect` (providers + Epic login + `lobby/index.html` 4-slot layout + room), `Wallet` (Xsolla + 4 membership cards), `Exchange` (5 coins + sparklines + keypad), `Magazines`.
  - Games: `Neon Drift`, `Lane Rush`, `Brick Breaker`, `2048 Tiles` (`GameHost` intro/play/pause/over).
  - Extra `src/apps/` parity: `Vehicle Audio`, `Calculator`, `Navigation` (`MapView`), `Lap Timer`, `Feed`, `Game Center`, `Notes`.
- **Gate 3:** Visually verify every app and internal tab/modal against HTML Reference PNGs.

### Phase 4 — All 8 Screensavers (`FrontierOsScreensaver.slang`)
- Wire `FrontierOsScreensaverController` + `FrontierOsScreensaver.slang` for all 8 scenes (`1: Filament` .. `8: Cherry`), clock toggle, scene dots, pause badge, idle timer, and touch-to-wake.
- **Gate 4:** Visually verify all 8 screensavers at matched timestamps against HTML WebGL2 captures.

### Phase 5 — AutoSpace Integration & Final Visual Sign-Off
- Wire `FrontierOsHmiEncoder` into `Projects/AutoSpace/Source/Cockpit/VehicleCockpitInstrumentation.{h,cpp}` & `AutoSpaceLaunch.cpp` (live telemetry, physics/lights/paint sync, 3D cockpit raycast touch/scroll).
- **Gate 5:** Run full `Tools/VerifyFrontierOsVisualParity.py --all` audit (~75+ screens) and visually inspect all diff sheets until zero divergence remains.
