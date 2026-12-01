# Shader Optimization Audit Report — Magic-Literal Census, Anti-Pattern Census, Ranked Opportunities

> **TL;DR**: Micro-level shader code in Frontier **is** already tight (quantized CWBVH8 traversal, 3-LUT sky,
> SVGF, push constants, bind-once descriptors, `-O3` direct SPIR-V, zero FP64). The remaining headroom is
> **structural**: `13,589` unexplained inline literals, `0` wave-level intrinsics, `0` specialization constants,
> `0` GPU debug labels, `179` `pow(x, literal)` sites, `37` debug channels compiled into the production
> per-pixel kernel, and `4` single-thread dispatches. Batch 1 annotated the hottest file
> (`TinyBvh8Traversal.slang`, `108 → 1`, code byte-identical).
>
> **Procedure authority**: [`SKILL-ShaderOptimization.md`](../AgenticInstructions/SKILL-ShaderOptimization.md).
> Date: `2026-12-01` · Branch: `arena/906e8c9a-frontier` · Baseline commit: `4209ab6`.

---

## 🧩 1. Method

| Step | Command | Produces |
| :--- | :--- | :--- |
| Inventory literals | `python3 Automation/AuditShaderNumericLiterals.py --top 45 [--verbose]` | Per-file `Magic / Annotated / Named / Index / Trivial` counts (comments stripped, `static const` lines excluded) |
| Inventory anti-patterns | `python3 Automation/AuditShaderPatternCensus.py` | Corpus counts of `pow / exp / normalize / length / division / discard / wave / atomic / barrier / numthreads / bindings` |
| Repetition analysis | Scanner sites → frequency by normalized value and by file | Implicit constants (`0.08` ×24, `1.0e9` ×15 in one file) |
| Toolchain review | `CMakeLists.txt` L395–460 · `Automation/PrepareShaderToolchain.py` | `slangc` flag table |
| Host-side review | `grep` over `Engine/` for timestamps, `VkPipelineCache`, specialization, labels, queues, validation | Profiling / dispatch-order readiness |
| External research | Slang SPIR-V guide · Slang #14752 · NVIDIA AAP · Vulkan guide · AMD RDTS 2026 · Nsight 2026.1 | §7 of the skill document |

---

## 🔴 2. Magic-Literal Ledger (top 25 of 157 units — 80.8 % of all targets)

> Root `Engine/Shaders` · 157 `.slang` units · 43,423 lines · **13,589 unannotated magic literals** · 269 annotated inline · 461 named constants · 2,429 subscript indices · 11,136 trivial

| # | Shader unit | Lines | Magic | Annotated | Share | Cum. |
| :-: | :--- | ---: | ---: | ---: | ---: | ---: |
| 1 | `Engine/Shaders/GeometricRaster/WorldViewportRadiometricCompute.slang` | 6983 | 1963 | 18 | 14.3 % | 14.3 % |
| 2 | `Engine/Shaders/Atmosphere/CelestialDiscStarCompute.slang` | 1551 | 939 | 0 | 6.9 % | 21.2 % |
| 3 | `Engine/Shaders/GeometricRaster/InspectorPreviewCompute.slang` | 565 | 640 | 19 | 4.7 % | 25.9 % |
| 4 | `Engine/Shaders/ParticleSpace/ParticleStrandRasterization.slang` | 638 | 596 | 0 | 4.4 % | 30.2 % |
| 5 | `Engine/Shaders/ParticleSpace/ParticleShapeAnchor.slang` | 551 | 508 | 0 | 3.7 % | 33.9 % |
| 6 | `Engine/Shaders/SurfelGi/SurfelGiCommon.slang` | 1844 | 389 | 3 | 2.8 % | 36.8 % |
| 7 | `Engine/Shaders/MaterialSpace/DynamicMaterialResolve.slang` | 446 | 376 | 16 | 2.7 % | 39.5 % |
| 8 | `Engine/Shaders/ParticleSpace/ParticleSpriteRasterization.slang` | 451 | 359 | 0 | 2.6 % | 42.1 % |
| 9 | `Engine/Shaders/GeometricRaster/CameraVisualEffects.slang` | 702 | 336 | 2 | 2.5 % | 44.6 % |
| 10 | `Engine/Shaders/SurfelGi/SurfelGiSpecularResolve.slang` | 998 | 290 | 4 | 2.1 % | 46.7 % |
| 11 | `Engine/Shaders/Baking/ThumbnailSpecimenCompute.slang` | 323 | 276 | 8 | 2.0 % | 48.7 % |
| 12 | `Engine/Shaders/SurfelGi/SurfelDirectLighting.slang` | 1017 | 275 | 2 | 2.0 % | 50.7 % |
| 13 | `Engine/Shaders/GeometricRaster/UVTileRasterization.slang` | 371 | 263 | 0 | 1.9 % | 52.6 % |
| 14 | `Engine/Shaders/GlobalIllumination/DeterministicRadianceIntegration.slang` | 1971 | 219 | 0 | 1.6 % | 54.2 % |
| 15 | `Engine/Shaders/Atmosphere/VolumetricFogCompute.slang` | 487 | 185 | 4 | 1.4 % | 55.6 % |
| 16 | `Engine/Shaders/SurfelGi/SurfelRadiosityIntegrate.slang` | 399 | 175 | 0 | 1.3 % | 56.9 % |
| 17 | `Engine/Shaders/Atmosphere/SkyViewTransmittanceCompute.slang` | 608 | 169 | 0 | 1.2 % | 58.1 % |
| 18 | `Engine/Shaders/Instrumentation/InstrumentPrimitiveRasterization.slang` | 638 | 166 | 0 | 1.2 % | 59.3 % |
| 19 | `Engine/Shaders/SurfelGi/SurfelGiMatteResolve.slang` | 669 | 156 | 0 | 1.1 % | 60.5 % |
| 20 | `Engine/Shaders/Fluid/FluidOverlayRasterization.slang` | 331 | 155 | 0 | 1.1 % | 61.6 % |
| 21 | `Engine/Shaders/Atmosphere/VolumetricCloudCompute.slang` | 377 | 153 | 4 | 1.1 % | 62.7 % |
| 22 | `Engine/Shaders/GeometricRaster/SurfaceShading.slang` | 344 | 150 | 0 | 1.1 % | 63.8 % |
| 23 | `Engine/Shaders/Atmosphere/CloudDensity.slang` | 231 | 141 | 14 | 1.0 % | 64.8 % |
| 24 | `Engine/Shaders/Baking/MeshThumbnailPbrRaster.slang` | 326 | 141 | 0 | 1.0 % | 65.9 % |
| 25 | `Engine/Shaders/ParticleSpace/ParticleShadingCommon.slang` | 277 | 140 | 0 | 1.0 % | 66.9 % |

**Literal roles** (what the `13,589` actually are — sampled across the top 12 units):

| Role | Share (est.) | Examples | Annotation emphasis |
| :--- | ---: | :--- | :--- |
| Epsilon / guard | ~6 % | `1.0e-12`, `1.0e-11`, `1.0e-16`, `0.0001`, `1e-05`, `1e-06` | *What* is guarded (div-by-zero, degenerate triangle, zero normal) + failure mode both ways |
| Threshold / tuning weight | ~45 % | `0.35`, `0.55`, `0.45`, `0.14`, `0.85`, `0.22` (BRDF / cloud / star / glass weights) | Physical origin (F0, IOR, albedo floor) or "artist-tuned, do not change without A/B `.png`" |
| Bias / offset / scale | ~20 % | `0.08` ray bias, `0.015` glass hop, `256.0` quantization scale, `0.5` midpoints | Unit + host-contract cross-reference |
| Sentinel / budget / count | ~12 % | `60000.0`, `1.0e9`, `3500.0`, `120.0`, `4u` glass layers, `24u` stack depth | Why this number is the cut-off |
| Bit-field / packing | ~10 % | `0x00FFFFFF`, `0x007F8000`, `>> 23u`, `<< 8u` | Field layout diagram in a `// 💡` note above |
| Resolution / group size | ~7 % | `8x8x1`, `64x1x1`, `2048`, `1024`, `256` | Why this shape (wave multiple, tile size, LUT size) |

---

## 🔍 3. Anti-Pattern Census (comments stripped, 157 units, 43,256 lines)

| Metric | Count | Reading |
| :--- | ---: | :--- |
| `pow()` calls | 281 | **179 take a literal exponent** (`2.0`, `5.0`, `1.5`, `1.35` …) — mechanical reduction candidates |
| `exp()` / `log()` / `log2()` / `exp2()` | 248 / 10 / 10 / 8 | Verify `exp → exp2` lowering in `spirv-dis` |
| Trig (`sin cos atan2 …`) | 522 | Mostly sky / star / flare math — hoist loop-invariants |
| `normalize()` / `length()` | 450 / 278 | Audit pairs that compute the same magnitude twice |
| Float division sites | 1543 | Mostly integer index math; the float subset needs reciprocal hoisting |
| Division by non-power-of-2 literal | 3 | 🟢 negligible |
| Inline π / τ literals (code only) | 6 | 🟢 shared constants header is honoured — but 6 files keep **private** `Pi` copies |
| `discard` | 49 | `OpKill` under `spirv_1_3`; becomes `OpDemoteToHelperInvocation` under `spirv_1_6` |
| `for` / `while` loops | 326 / 26 | 26 unbounded `while` sites limit occupancy |
| `[loop]` / `[unroll]` / `[noinline]` | 81 / 37 / 31 | Deliberate — re-check `[loop]` on fixed small trip counts |
| **Wave / subgroup intrinsics** | **0** | 🔴 Entire cooperation tier unused |
| Atomics / group-shared / barriers | 43 / 44 / 24 | Candidates for wave-reduced atomics and barrier audit |
| FP64 (`double`) | 0 | 🟢 (2 hits are the word "double" inside comments) |
| `numthreads` shapes | `8x8x1` ×57 · `64x1x1` ×44 · `8x8x4` ×11 · `256x1x1` ×4 · `4x4x4` ×1 · `3x8x1` ×1 · `1x1x1` ×4 | `3x8x1 = 24` is sub-wave; `1x1x1` are finalize kernels |
| Descriptor bindings | 713 in `set0`, 4 in `set1` | 🟢 bind-once global set |
| Push-constant blocks | 28 | 🟢 |
| Spec constants (`VkSpecializationMapEntry`) | 0 | 🔴 mode / debug branches are uniform-buffer branches |
| GPU debug labels (`vkCmdBeginDebugUtilsLabel`) | 0 | 🔴 profilers see anonymous dispatches |
| Timestamp queries | present (`VulkanWorldRenderSequence`, `SurfelGiRenderPass`) | 🟢 extend to every labelled region |
| `VkPipelineCache` | in-memory only | 🚩 persist to disk |
| Validation layers / tooling info hooks | 0 | 🚩 add GPU-assisted validation in `Development` |

---

## 🟢 4. What Is Already Well Optimized (do not touch without a measured reason)

| Area | Evidence |
| :--- | :--- |
| BVH traversal | `TinyBvh8Traversal.slang`: quantized 8-wide CWBVH, exponent-field bit unpack (no multiply), branch-free sign-mask slab swaps, one reciprocal Möller–Trumbore, front-to-back octant ordering, `[loop]` + `[noinline]`, shadow-specific early exit with tinted thin-glass transmittance |
| Sky / atmosphere | Bruneton/Hillaire 3-LUT (`256x64`, `32x32`, `192x108`), Neumann HG phase inlined, `FRONTIER_ATMOSPHERE_EMBEDDED` to avoid duplicate LUT fetch paths |
| GI | 4-tier deterministic direct + 3-step joint SVGF (`SurfelGi*`), CWBVH8 `HighEnd` path, `120–155 FPS` on RX 9060 XT per `SurfelGiCompletionReport.md` |
| Resource binding | Single bind-once `set0`; 28 push-constant blocks for small per-dispatch data |
| Compile | `-O3` + `-emit-spirv-directly` + `-fvk-use-entrypoint-name`; no `.glsl` / `.hlsl`; no FP64 |
| Register pressure | Scratch spills eliminated on the low-end shadow path (`LowEndZeroSpillShadowAccelerationReport.md`, `4209ab6`) |
| Pipeline reuse | Persistent in-memory `VkPipelineCache`; `CompiledShaders/` per entry point |
| Shared constants | `Engine/Shaders/Shared/ShaderMathConstants.slang` exists and is the only source of π in 10 units |

---

## 🚩 5. Ranked Opportunity Ledger

> **Legend — Benefit: 🔴 high / 🚩 medium / ✔️ low · Effort: ✔️ low / 🚩 medium / 🔴 high · Risk: ✔️ low / 🚩 medium**
> Order = benefit ÷ effort, risk-gated. Each row follows the eight-step loop in the skill document.

| ID | Category | Location | Finding | Action | Benefit | Effort | Risk |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :---: |
| O-01 | Toolchain | `CMakeLists.txt` L424–460 · `Engine/GeometricRaster/` | No `-g`; `0` GPU debug labels → RGP / RenderDoc / Nsight blind | Skill §9 T1 + T2 | 🔴 | ✔️ | ✔️ |
| O-02 | Factorize · Toolchain | `WorldViewportRadiometricCompute.slang` `ComputeEntry` L4588+ (37 debug channels), `EngineShadowReflPad.x` engine modes | Mode / debug selection via UBO branches inside the per-pixel kernel; `0` spec constants | Skill §9 T3 (spec constants / per-variant `-D`) + §4 F5 | 🔴 | 🚩 | 🚩 |
| O-03 | Wave-level | corpus (`0` intrinsics) | No wave early-out, compaction, quad reads, or tile reductions | Skill §8 table — start with shadow-loop `WaveActiveAllTrue` and à-trous `QuadReadAcross*` | 🔴 | 🚩 | 🚩 |
| O-04 | Reduce (algebra) | `CloudDensity.slang:96–97, 211` · `LensFlareBakeCompute.slang:56, 66–71, 90–98` · `LensFlareCompute.slang:101–103` · `CelestialDiscStarCompute.slang:547, 983, 1117–1119, 1280, 1464, 1518` · `SkyViewTransmittanceCompute.slang:454, 543` · `ThumbnailSpecimenCompute.slang:35–36` · `MeshThumbnailPbrRaster.slang:170, 227, 303, 314` · `CloudTransport.slang:294` · `BakeSurfaceTransferCompute.slang:232` · `BakeViewportPreview.slang:88` | 179 `pow(x, literal)` sites | Skill §7 rewrites (`x*x`, Schlick chain, `x*sqrt(x)`) | 🚩 | ✔️ | ✔️ |
| O-05 | Factorize | `MeshThumbnailPbrRaster` · `InstrumentPrimitiveRasterization` · `SketcherEdge` · `SketcherReferenceSurface` · `SurfelGiCommon` (+ header) | Private `Pi` constants in 6 units | Include `Shared/ShaderMathConstants.slang`, delete copies | ✔️ | ✔️ | ✔️ |
| O-06 | Factorize | `TinyBvh8Traversal.slang` L150–215 vs L308–361 | Identical ~45-line node-fetch + child-test block in both traversal functions | One inlined helper (Slang `-O3` inlines; verify VGPR count unchanged with RGA) | ✔️ | ✔️ | ✔️ |
| O-07 | Factorize | `SkyViewTransmittanceCompute.slang:454` and `:543` | Henyey-Greenstein phase function duplicated | One helper | ✔️ | ✔️ | ✔️ |
| O-08 | Factorize (constants) | `WorldViewportRadiometricCompute.slang` | `0.08` ×24 (primary ray bias), `1.0e9` ×15 (miss sentinel), `0.0001` ×64, `1e-05` ×33, `1e-06` ×28, `60000.0`, `3500.0`, `0.015` | Purpose-named constants per skill §3.4 | 🚩 | ✔️ | ✔️ |
| O-09 | Memoize (per-frame) | `WorldViewportRadiometricCompute.slang` L4601–4606 and siblings | Per-pixel `1.0 / float(Width)`, `NdcX * TanHalfFovX` re-derivation | Fold into `ViewportInverseExtent` / pre-scaled camera uniforms | ✔️ | ✔️ | ✔️ |
| O-10 | Memoize (per-invocation) | corpus | 450 `normalize` + 278 `length` | Audit same-vector pairs; single `length` + divide | 🚩 | ✔️ | ✔️ |
| O-11 | Memoize (pipeline) | `Engine/GeometricRaster/` | `VkPipelineCache` not persisted | Disk blob; cold-start compile removed | 🚩 | ✔️ | ✔️ |
| O-12 | Reorder (dispatch) | `WorldViewportRadiometricCompute.slang` `BackgroundSkyCompositeEntry` L6108 · `VolumetricMediaCompositeEntry` L6134 · `DenoiseCompositeEntry` L6237 · `MotionBlurPostEntry` L6864 | Four consecutive full-screen dispatches | Evaluate pairwise fusion (saves a full-screen read + write + barrier each) | 🚩 | 🚩 | 🚩 |
| O-13 | Reorder (dispatch) | `WorldClusterCullCompute.slang:427` · `SurfelActiveFinalize.slang:10` · `SurfelTileFinalize.slang:10` · `VectorModifierExpand.slang:14` | `[numthreads(1,1,1)]` finalize kernels | Fold into producer's last invocation or `vkCmdFillBuffer` | ✔️ | ✔️ | ✔️ |
| O-14 | Reorder (group shape) | `FluidGradientShiftCompute.slang:85` | `3x8x1 = 24` threads (sub-wave) | `32x1x1` or `64x1x1` | ✔️ | ✔️ | ✔️ |
| O-15 | Reorder (loops) | 81 `[loop]` sites | Some guard fixed small trip counts | Switch those to `[unroll]` | 🚩 | ✔️ | ✔️ |
| O-16 | Reorder (loops) | 26 `while` sites | Unbounded loops | Bound where the data allows | 🚩 | 🚩 | 🚩 |
| O-17 | Toolchain | `CMakeLists.txt` L431 `-profile spirv_1_3` | Two versions below the Vulkan 1.3 target | Skill §9 T4 evaluation (`spirv_1_6`) | 🚩 | ✔️ | ✔️ |
| O-18 | Toolchain (CI) | `CMakeLists.txt` shader section · `.github/workflows` | No SPIR-V size / VGPR / scratch regression gate | Skill §9 T6 + T7 (RGA offline + `spirv-dis` diff) | 🔴 | 🚩 | ✔️ |
| O-19 | Toolchain | 49 `discard` sites | `OpKill` kills helper invocations | Resolved by T4 (`OpDemoteToHelperInvocation`) | ✔️ | ✔️ | ✔️ |
| O-20 | Annotate | 157 units | 13,589 unexplained literals | Skill §3 — batches in §6 below | 🔴 | 🔴 | ✔️ |
| O-21 | Reduce | 248 `exp` sites | Possible `exp2` lowering missed | Confirm in `spirv-dis`; rewrite only where missed | ✔️ | ✔️ | ✔️ |
| O-22 | Reorder (barriers) | 24 barrier sites | Dependency list not documented | Per-barrier RAW justification; drop over-synchronisation | 🚩 | 🚩 | 🚩 |
| O-23 | Reorder (queues) | `Engine/GeometricRaster/` (89 queue references) | Cloud / sky / fog updates likely share the graphics queue | Verify; move graphics-independent updates to async compute | 🚩 | 🔴 | 🚩 |
| O-24 | Factorize | `WorldViewportRadiometricCompute.slang` L4700–4760 | `if (DebugMode == n) … else if …` chain | `switch` or table-driven; removed entirely under O-02 | 🚩 | 🚩 | 🚩 |
| O-25 | Naming | `TinyBvh8Traversal.slang` | `kCwbvh*`, `kBlasStackMax` carry the barred `k`-prefix (BKL-011 legacy) | Rename during the next annotation batch (`CwbvhOpaqueShadowBit`, `BlasStackDepth`) | ✔️ | ✔️ | ✔️ |
| O-26 | Naming | `TinyBvh8Traversal.slang` shadow traversal | `InvDirSq` is actually `1 / |D|` (rsqrt of the dot), not squared | Rename `InverseDirectionLength` | ✔️ | ✔️ | ✔️ |

---

## 📝 6. Annotation Progress

| Batch | Unit | Magic before | Magic after | Code identical | Status |
| :---: | :--- | ---: | ---: | :--- | :--- |
| 1 | `GeometricRaster/TinyBvh8Traversal.slang` | 108 | 1 | 🟢 verified (strip-comments diff) | 🟢 done — comment-only; compile check pending `slangc` availability |

**Queue** (one unit per session, each split by section for files over 1,000 lines):

| Order | Unit | Magic | Suggested split |
| :-: | :--- | ---: | :--- |
| 2 | `GeometricRaster/WorldViewportRadiometricCompute.slang` | 1963 | 4 batches: L1–1098 structs/constants · L1099–2951 BVH + BRDF · L2952–4188 reflections + portals · L4189–6983 entry points |
| 3 | `Atmosphere/CelestialDiscStarCompute.slang` | 939 | 2 batches (catalogue constants / rendering) |
| 4 | `GeometricRaster/InspectorPreviewCompute.slang` | 640 | 1 batch |
| 5 | `ParticleSpace/ParticleStrandRasterization.slang` | 596 | 1 batch |
| 6 | `ParticleSpace/ParticleShapeAnchor.slang` | 508 | 1 batch |
| 7 | `SurfelGi/SurfelGiCommon.slang` | 389 | 1 batch (shared header — unlocks 12 dependents) |
| 8+ | ledger §2 rows 7–25 | — | — |

---

## 🔍 7. Research Digest (2026-12-01)

| Finding | Impact on Frontier | Source |
| :--- | :--- | :--- |
| Slang inlines every call at `-O1`+ with **no size limit**; a production path tracer grew to 1.6 M SPIR-V words and `120–148 s` in `vkCreateComputePipelines`; `-O0` is not a fix (up to 5× slower kernels); freezing spec constants + `spirv-opt --eliminate-dead-branches` cut it to 420 k words / 13 s | The 6,983-line `WorldViewportRadiometricCompute.slang` is exactly this shape. Split by mode (O-02) and add a `vkCreateComputePipelines` timing + SPIR-V size gate (O-18) | [Slang #14752](https://github.com/shader-slang/slang/issues/14752) |
| `slangc -profile spirv_1_6` emits `OpDemoteToHelperInvocation` for `discard`; `spirv_1_5` emits `OpKill` | 49 `discard` sites (O-19) | [Slang SPIR-V guide](https://shader-slang.org/slang/user-guide/spirv-target-specific.html) |
| `slangc` layout flags: `-fvk-use-scalar-layout` / `-dx-layout` / `-c-layout` / `-gl-layout`, `-fvk-*-shift`, `-fp-mode`, `-fspv-reflect`, `-g` | UBO compaction (skill T9), reflection in CI (T10) | [slangc manpage](https://manpages.ubuntu.com/manpages/stonking/man1/slangc.1.html) |
| NVIDIA: wave intrinsics over shared memory; thread-group ID swizzling for L2; `8x8x1` / `16x16x1` for full-screen; larger groups when most invocations early-out; gather instructions; structured over raw buffers; push constants; spec constants | O-03, O-15, T3 | [NVIDIA AAP: Shaders](https://developer.nvidia.com/blog/advanced-api-performance-shaders/) |
| Subgroup shuffles are ~10× faster than shared-memory exchange for reductions; fuse passes; vectorise; tile; async compute | O-03, O-12, O-23 | [Vulkan docs — optimization techniques](https://docs.vulkan.org/tutorial/latest/ML_Inference/Debugging_and_Performance/05_optimization_techniques.html) |
| Subgroup ops core since Vulkan 1.1; reduced precision doubles throughput on mobile but needs per-GPU validation; `VK_IMAGE_USAGE_STORAGE_BIT` disables compression on some embedded GPUs | Android portability notes (skill §8) | [Vulkan guide — embedded](https://docs.vulkan.org/guide/latest/embedded_programming.html) |
| AMD RGP 2.7 (2026-06): source ↔ ISA side-by-side, **Average active lanes** divergence column (RDNA4 / RX 9060 XT), RDP command-line capture, pure-compute Vulkan profiling | Primary profiler for the reference GPU — needs `-g` + labels (O-01) | [GPUOpen RDTS](https://gpuopen.com/learn/radeon-developer-tool-suite-shader-source-code/) · [RGP releases](https://github.com/GPUOpen-Tools/radeon_gpu_profiler/releases) |
| Nsight Graphics 2026.1: GPU Trace on capture replay, live shader editor, shader debugger data tips, header-only SDK (beta) | NVIDIA-side workflow | [Nsight 2026.1](https://developer.nvidia.com/nsight-graphics/getting-started/release-note-v2026.1) |
| RenderDoc 1.28 (2026-05): Vulkan 1.4 captures | Cross-platform frame inspection | [Tool comparison 2026](https://shop.bottegadelsarto.com/opinion/gpu-diagnostic-tools-for-developers-comparison-537560) |

---

## ⚠️ 8. Honest Gaps

| Gap | Why | Remedy |
| :--- | :--- | :--- |
| Batch 1 not compiled in-sandbox | `slangc` lives in git-ignored `ExternalPackages/` (not fetched here) | Comment-only change, strip-comments diff identical; first CI / local build verifies |
| No timing numbers in this report | No GPU in the sandbox | O-01 first, then per-dispatch baseline rows appended here |
| Census is regex-based | `DynamicBranch` (934) is a heuristic upper bound; `FloatDivision` includes integer index math | Treat as triage, confirm per site |
| `13,589` literals not yet annotated | Scale: multi-session by design | Queue in §6, one unit per session, KPI = scanner `Magic` count |
