# Shader Optimization — Master Skill Document

> **TL;DR**: The mandatory procedure every agent follows when asked to *optimize* `Engine/Shaders/**/*.slang`
> (or the Vulkan dispatch order that drives them). Eight steps, in order: **Inventory → Annotate → Measure →
> Factorize → Memoize → Reorder → Reduce → Verify**. No step may be skipped, no optimization lands without a
> measured baseline and a pixel-delta gate. Micro-level code in Frontier is already tight; the headroom is
> **structural** (undocumented constants, duplicated expressions, per-pixel re-derivation of per-frame facts,
> zero wave-level cooperation, no specialization constants, anonymous dispatches in profilers).

> **Companion evidence**: [`Documentation/Plans/ShaderOptimizationAuditReport.md`](../Plans/ShaderOptimizationAuditReport.md)
> holds the current census, the ranked opportunity ledger, and the annotation progress table.

---

## 🔴 1. Gates — Non-Negotiable Before Any Optimization

| Gate | Rule | How Verified |
| :--- | :--- | :--- |
| Quality | Pixel delta `<= Constants::MaximumOptimizationPixelDelta (0.05)` vs. before `.png`, or strictly better converged SNR. **Never** checkerboard / half-pixel / spatial subsampling. | `Exhibits/*Validation` before/after `.png`, compared via `read_file` |
| Language | `.slang` only, compiled by `slangc` (`CMakeLists.txt` §`SLANG -> SPIR-V`). Never `.glsl` / `.hlsl`. | `find Engine/Shaders -name '*.glsl'` returns nothing |
| Semantics | Comment-only edits must leave code **byte-identical** once comments are stripped. Refactors must keep SPIR-V instruction count flat or lower unless a measured win justifies growth. | Strip-comments diff; `spirv-dis` count diff |
| Baseline | Every perf claim needs a before number: timestamp query (`VulkanWorldRenderSequence`), RGP / Nsight dispatch timing, or `FrontierTiming.log`. "It should be faster" is not a result. | Timing artifact pasted into the report |
| Fidelity | Never downgrade an algorithm into an approximation to gain speed (`CLAUDE.md` §2.1). | Algorithm identity stated in the report |
| Naming | New identifiers: mechanism-first PascalCase, unit-tagged, no `And`, no `k`-prefix, nothing from `BannedWordsVocabulary.md` (so `PrimaryRayBiasMeters`, never `kRayBias` / `RayCache`). | `SKILL-Naming.md` 7-gate check |
| Persistence | Commit + push after every milestone and before ending the turn (`CLAUDE.md` §2.0). | `git status` clean |

---

## 🧩 2. The Eight-Step Loop

| Step | Name | Action | Tool / Artifact | Output |
| :---: | :--- | :--- | :--- | :--- |
| ① | **Inventory** | Rank every `.slang` unit by unannotated literal count and anti-pattern density. | `python3 Automation/AuditShaderNumericLiterals.py --top 45` · `python3 Automation/AuditShaderPatternCensus.py` | Ledger table (§3 of report) |
| ② | **Annotate** | Explain every `Magic` literal: what it is, its role, why this value (§3). Hoist repeats to named constants. | Scanner `Magic` count → `0` for the chosen file | Annotated `.slang`, code-identical |
| ③ | **Measure** | Capture baseline: `.png` proof + per-dispatch GPU time + VGPR / scratch usage. | Timestamp queries · RGP / Nsight · RGA offline ISA | Baseline row in report |
| ④ | **Factorize** | Collapse duplication: shared constants, shared helpers, common sub-expressions, split monolithic kernels by mode (§4). | §4 pattern table | Smaller SPIR-V, identical pixels |
| ⑤ | **Memoize** | Stop recomputing known facts: per-frame values to uniforms, per-tile values to a tiny pre-dispatch, per-invocation values to locals, temporal reuse, persistent `VkPipelineCache` (§5). | §5 tier table | Fewer instructions / fetches |
| ⑥ | **Reorder** | Early-outs by exit probability, loop-invariant hoisting, bounded loops, dispatch fusion / async queues, remove single-thread dispatches (§6). | §6 tables | Fewer wasted lanes / dispatches |
| ⑦ | **Reduce** | Algebraic strength reduction: `pow` → multiplies, division → hoisted reciprocal, `exp` → `exp2`, `normalize`+`length` → one pass (§7). Wave-level cooperation (§8). Toolchain flags (§9). | `spirv-dis` instruction mix | Lower SFU / DIV count |
| ⑧ | **Verify** | Re-run scanners, pixel gate, timing gate, update report ledger, rebuild Markdown Studio, commit + push. | §10 toolkit · report §6 table | 🟢 status row |

🔴 **One file, one category per iteration.** Mixed edits make the pixel gate and the `git blame` useless.

---

## 📝 3. Step ② — Magic-Literal Annotation Standard

### 3.1 Classification (what the scanner counts)

| Class | Definition | Action |
| :--- | :--- | :--- |
| `Trivial` | `0`, `1`, `2`, `-1` and float forms | Leave. Exception: when used as a *threshold* or *selector* (e.g. `0.5` choosing half-resolution) → annotate. |
| `Index` | Literal inside `[...]` | Annotate when the slot is not obvious from the declaration comment. |
| `Named` | Literal on a `static const` / `const` / `let` line | Already named — ensure the declaration carries `// [unit] - what · why`. |
| `Annotated` | Inline literal on a line that already has a `//` comment | Done. |
| `Magic` | Everything else inline | **Target.** Every one gets an explanation. |

### 3.2 Comment Grammar

```
<code>  // [unit] - What it is · Role in this expression · Why this value (and what breaks if it changes)
```

* **Unit tags** (`SKILL-Formatting.md` §3 extended for GPU work): `[m]` `[m²]` `[rad]` `[sr]` `[s]` `[ms]` `[px]`
  `[idx]` `[count]` `[mask]` `[bit]` `[0-1]` `[-]` (dimensionless) `[q]` (quantized node / texel space) `[1/m]`
  `[1/m²]` `[K]` `[cd]` `[lm]` `[B]` `[B/texel]`.
* **Role vocabulary** — one of, stated explicitly: `epsilon` · `bias/offset` · `threshold` · `scale/normalizer` ·
  `sentinel` · `budget/count` · `tuning weight` · `bit-field/packing` · `physical constant` · `group size`.
* Short facts go **trailing** on the line (comment starts at column `<= 118`, aligned within the block).
  The *why* that needs more than one line goes **above** as `// 💡` (rationale) or `// 📝` (mechanism) or
  `// ⚠️` (ordering / precision hazard).
* 🔴 Never restate the number (`// 0.08`). State the physical meaning and the failure mode both ways
  (`raises → peter-panning; lowers → shadow acne`).

### 3.3 Worked Example (from `TinyBvh8Traversal.slang`, batch 1)

```slang
// Before
float3 SafeD   = select(abs(D) > float3(1.0e-12), D, float3(1.0e-12));
float3 RDs     = RD * 256.0;
uint   SignMx  = 0u - (asuint(RD.x) >> 31u);

// After
float3 SafeD   = select(abs(D) > float3(1.0e-12), D, float3(1.0e-12)); // [-]         - 1e-12 floor on |D| components before reciprocal: blocks Inf/NaN for axis-aligned rays
float3 RDs     = RD * 256.0;                                             // [1/m]      - Scales the reciprocal into CWBVH quantized node space (256 levels per unit extent)
uint   SignMx  = 0u - (asuint(RD.x) >> 31u);                             // [mask]     - 0xFFFFFFFF when RD.x < 0 (else 0): branch-free sign mask for min/max swap
```

### 3.4 Hoisting Rule (inline comment → named constant → shared header)

| Condition | Action | Destination |
| :--- | :--- | :--- |
| Same literal, same meaning, `>= 2` sites in one file | `static const float PrimaryRayBiasMeters = 0.08; // [m] - …` and use the name at every site | Top of the file (or the domain constants section) |
| Same meaning across `>= 2` files (math / physics) | Move to the shared constants header | `Engine/Shaders/Shared/ShaderMathConstants.slang` |
| Same meaning across `>= 2` files (domain, e.g. surfel radii, tile sizes) | Move to the domain shared header | e.g. `Engine/Shaders/SurfelGi/SurfelGiCommon.slang` |
| Literal encodes a host contract (binding, struct stride, tag bit) | Name it **and** cross-reference the C++ owner in the comment | Shader + `Engine/GeometricRaster/…` counterpart |

### 3.5 Progress KPI

`AuditShaderNumericLiterals.py` prints `Magic` (targets left) and `Annotated` (done) per file. The report's
progress table is updated every session; `Annotated` may never decrease.

---

## 💡 4. Step ④ — Factorization Patterns

| # | Pattern | How to detect | Action | Frontier evidence (2026-12-01) |
| :---: | :--- | :--- | :--- | :--- |
| F1 | Implicit constant repeated with one meaning | Scanner frequency table (`0.08` ×24, `1.0e9` ×15 in one file; ~770 epsilon sites corpus-wide) | Hoist to one named constant per meaning; distinct meanings get distinct names (`SafeDivideEpsilon`, `DegenerateAreaEpsilon`, `PrimaryRayBiasMeters`) | `WorldViewportRadiometricCompute.slang` `0.08` ray bias ×24 |
| F2 | Per-file copies of mathematical constants | `grep -E 'const\s+float\s+\w*(Pi\|Tau)'` | `#include "../Shared/ShaderMathConstants.slang"`, delete local copies | 6 files keep private `Pi` constants; only 10 / 157 include the shared header |
| F3 | Duplicated function body / block | Read siblings; diff-level sameness | One helper; Slang inlines at `-O3` so call cost is zero. Keep `[noinline]` only where register pressure demands it | Node-fetch + child-test block duplicated across `TraverseSingleBlasCwbvh8` and `IntersectBlasShadowTransmittanceCwbvh8`; HG phase function duplicated at `SkyViewTransmittanceCompute.slang:454` and `:543` |
| F4 | Repeated sub-expression | Eye + `spirv-dis` (same `OpDot` on same operands) | Bind once to a local (`float NdotL = dot(N, L);`) and reuse | Pervasive in BRDF / lighting helpers |
| F5 | Monolithic kernel with unrelated modes | Count uniform-branced regions in one entry point | Split per fixed-per-dispatch mode into separate entry points **or** gate with specialization constants (§9) | 37 inline debug channels + 6 engine modes inside `ComputeEntry` / `HighEndBvhComputeEntry` (`WorldViewportRadiometricCompute.slang` L4588+) |
| F6 | `if (Mode == n) … else if …` chains | Grep `== [0-9]+u)` density | `switch` (jump table) or table-driven lookup | Debug-channel chain L4700–4760 |
| F7 | Re-derived per-pixel quantities that are per-frame constants | Any expression over only `WorldUniforms` fields and pixel coords | Fold on CPU into one uniform (`ViewportInverseExtent`, pre-scaled `TanHalfFov` terms) — see §5 | `1.0 / float(Width)` per pixel, L4601 |

---

## 🧩 5. Step ⑤ — Memoization (Retained Lookups)

> 💡 Never use `Cache` / `cache` in an identifier (`BannedWordsVocabulary.md`). Name the mechanism:
> `…LookupBuffer`, `…Repository`, `…RetainedImage`, `…PersistentRepository`, `PreviousFrame…`.

| Tier | Retain **what** | Retain **where** | Replaces | Frontier status / opportunity |
| :--- | :--- | :--- | :--- | :--- |
| T0 Build / bake | Scene-constant integrals | Textures / buffers computed offline or on change | Per-frame integration | 🟢 3-LUT sky, cloud noise volume, lens-flare bake, thumbnails |
| T1 Per-frame (CPU) | Anything depending only on camera / sun / viewport | UBO or push constant | Per-pixel arithmetic + divisions | 🚩 Fold `InverseViewportExtent`, pre-multiplied `NdcX * TanHalfFovX` terms, per-light packed vectors |
| T2 Per-frame (GPU) | Tile-constant facts (tile depth bounds, tile sky radiance, tile classification) | Tiny pre-dispatch writing a small buffer | Per-pixel recomputation | 🚩 Hi-Z / tile bounds via wave reductions (§8); `SurfelTileClassify` exists — extend |
| T3 Per-invocation | Values reused inside one invocation | Locals (`float Len = length(V); float3 N = V / Len;`) | Second `length` / `normalize` / `dot` | 🚩 450 `normalize` + 278 `length` sites; audit pairs |
| T4 Temporal | Last-frame result with reprojection + validity | Ping/pong images | Full recompute | 🟢 SVGF temporal, `SurfelShadowTemporal`, GI feedback — extend to sky / fog where camera is static |
| T5 Pipeline | Compiled `VkPipeline` by state key | `VkPipelineCache` (+ disk blob) | Driver recompiles at startup | 🟢 In-memory cache exists · 🚩 persist to disk; critical given Slang #14752 compile-time blow-up on large kernels |
| T6 Descriptor | Bound-once global descriptor set (713 bindings in `set0`) | One set, bound once | Per-dispatch descriptor writes | 🟢 Already the pattern; keep every new buffer in `set0` |

---

## 🚩 6. Step ⑥ — Execution Reordering

### 6.1 Inside One Kernel

| Rule | Why | Detection |
| :--- | :--- | :--- |
| Order early-outs by `P(exit) × cost(saved)`: uniform tests first, then cheap coherent tests, then wave-coherent skips (`WaveActiveAllTrue`), only then per-lane work | A wave that exits before the BVH loop saves the whole loop | Read the first 30 % of each entry point |
| Hoist loop-invariants out of `for` / `while` bodies (326 `for`, 26 `while` sites) | Every hoisted `normalize` / `exp` / UBO read is `N-1` free removals | Any statement not referencing the loop index |
| Prefer bounded `for` over data-dependent `while` where the bound is known | Unbounded loops cap occupancy and block unrolling | `LoopWhile` census |
| Re-check every `[loop]` (81 sites): correct for BVH / ray-march loops, wrong for tiny fixed trips (4 lights, 4 glass spheres) → `[unroll]` | `[loop]` forbids unrolling; fixed small trips should unroll to expose ILP | Grep `[loop]` with constant bounds |
| Compute reciprocal once per traversal, never per iteration (`RD = 1.0 / SafeD`) | DIV is `~4×` MUL cost | `FloatDivision` census (1532 sites — most are integer index math; audit float ones) |

### 6.2 Across Dispatches

| Rule | Why | Frontier opportunity |
| :--- | :--- | :--- |
| Fuse producer → consumer full-screen dispatches when dimensions match and the only link is one image | Saves a full-screen read + write + barrier | `BackgroundSkyCompositeEntry` → `VolumetricMediaCompositeEntry` → `DenoiseCompositeEntry` → `MotionBlurPostEntry` (four full-screen dispatches in `WorldViewportRadiometricCompute.slang`) |
| Remove single-thread `[numthreads(1,1,1)]` finalize dispatches: fold into the producer's last invocation (atomic counter) or use `vkCmdFillBuffer` | A 1-thread dispatch still pays launch latency + a wave | `WorldClusterCullCompute.slang:427`, `SurfelActiveFinalize.slang:10`, `SurfelTileFinalize.slang:10`, `VectorModifierExpand.slang:14` |
| Keep thread-group size a multiple of the wave (32 NVIDIA, 64 AMD) | Sub-wave groups waste lanes | `FluidGradientShiftCompute.slang:85` uses `3x8x1 = 24` |
| Barriers only at real RAW cut points; `GroupMemoryBarrierWithGroupSync` only for shared memory | Over-syncing serializes waves | 24 barrier sites — list each with its dependency |
| Move graphics-independent updates (clouds, sky view, fog LUTs) to an async compute queue | Overlap with graphics | 89 queue references — verify a single queue today |
| Prefer larger groups when most invocations early-out | Fewer group launches | `8x8x1` (57 sites) for early-out-heavy kernels |

---

## 🔍 7. Step ⑦ — Algebraic Strength Reduction

| Before | After | Saves | Sites today |
| :--- | :--- | :--- | :--- |
| `pow(X, 2.0)` | `X * X` | `log2` + `exp2` (SFU) → 1 MUL | 179 `pow(x, literal)` total; `CloudDensity.slang:96–97`, `LensFlare*.slang`, `ThumbnailSpecimenCompute.slang:35–36` |
| `pow(X, 5.0)` (Schlick) | `X2 = X * X; X2 * X2 * X` | 2 SFU → 2 MUL | `CelestialDiscStarCompute.slang:547`, `MeshThumbnailPbrRaster.slang:227, 303` |
| `pow(X, 1.5)` | `X * sqrt(X)` | 2 SFU → 1 `sqrt` | `SkyViewTransmittanceCompute.slang:454, 543`, `CelestialDiscStarCompute.slang:983, 1464, 1518` |
| `exp(-pow(X, 2.0))` | `exp(-X * X)` | 2 SFU | `LensFlareBakeCompute.slang:56, 71, 90–96` |
| `exp(X)` in hot loops | `exp2(X * 1.4426950408889634)` | 1 MUL (compilers often do this — verify in `spirv-dis`) | 248 `exp` sites |
| `A / B` with loop-invariant `B` | `float InvB = 1.0 / B;` outside | DIV per iteration | Audit float sites among 1532 |
| `normalize(V)` then `length(V)` | `float Len = length(V); float3 N = V / Len;` | 1 `sqrt` + 3 MUL | 450 `normalize` / 278 `length` |
| `F = 1.0 / A` reused for U, V, T | ✔️ already | — | `TinyBvh8Traversal.slang` (reference pattern) |
| Non-integer tuning exponents `pow(X, 1.35)` | Keep, hoist out of loops, or LUT (§5 T2) | — | `CloudDensity.slang:211`, `CloudTransport.slang:294` |

🔴 **Non-degrading only**: every rewrite keeps IEEE semantics within the `0.05` pixel gate; `mad` / FMA contraction
changes results in the last bits — acceptable under the gate, never under a bit-exact requirement.

---

## 🧩 8. Step ⑦b — Wave-Level (Subgroup) Cooperation

**Current usage: `0` intrinsics in 157 shaders.** Vulkan 1.3 guarantees `basic` / `vote` / `ballot` / `shuffle`
for compute; `arithmetic` is exposed by every desktop driver — assert `VkPhysicalDeviceSubgroupProperties.supportedOperations`
at device creation and gate the shaders on it. Slang exposes the HLSL wave API on the SPIR-V target.

| Use | Intrinsic | Replaces | Frontier target |
| :--- | :--- | :--- | :--- |
| Whole-wave early-out for coherent rays | `WaveActiveAllTrue(Missed)` | Per-lane thin-glass accumulation when no lane hit | Shadow loops in `WorldViewportRadiometricCompute.slang`, `WideTreeRayQuery.slang` |
| Tile classification | `WaveActiveAnyTrue(IsSurfel)` / `WaveActiveBallot` | Shared-memory reduce + barrier | `SurfelTileClassify.slang` |
| Stream compaction | `WavePrefixSum(1)` + ballot → per-wave offset, one atomic per wave | Per-lane atomics (43 sites) | `SurfelActiveFinalize.slang`, `WorldClusterCullCompute.slang` |
| 2 × 2 neighbourhood reads | `QuadReadAcrossX / Y / Diagonal` | 3 texture loads per neighbour in à-trous / bilateral filters | `SurfelSvgfAtrous.slang`, `SurfelSpecularDenoise.slang`, `DisplayReconstructionFilter.slang` |
| Tile depth bounds (Hi-Z) | `WaveActiveMin / WaveActiveMax` | Shared-memory reduce | Hi-Z construction in `GeometricRaster/` |
| Leader-lane only work | `WaveIsFirstLane()` | `if (LocalIndex == 0)` with a barrier | Every compacted write |

---

## ⚠️ 9. Step ⑦c — Toolchain & Compile Pipeline

### 9.1 Current `slangc` invocation (`CMakeLists.txt` L424–460)

| Flag | Status | Note |
| :--- | :--- | :--- |
| `-target spirv -profile spirv_1_3 -emit-spirv-directly` | 🟢 | Direct SPIR-V (no GLSL round-trip). Profile is **two versions below** the Vulkan 1.3 target (SPIR-V 1.6). |
| `-fvk-use-entrypoint-name -matrix-layout-row-major` | 🟢 | Required for multi-entry files and the row-major UBO contract |
| `-O3` (spirv-opt present) / `-O0` fallback | 🟢 | Slang inlines every call at `-O1`+ with **no size limit** — see 9.2 |
| `-g` debug info | 🔴 **missing** | Without `OpLine` + non-semantic debug info, RGP / RenderDoc / Nsight cannot show source lines |

### 9.2 Recommended changes (decision table — **Benefit: 🔴 high / 🚩 medium / ✔️ low · Risk: ✔️ low**)

| # | Change | Benefit | Risk | Why / Reference |
| :---: | :--- | :---: | :---: | :--- |
| T1 | Add `-g` in `Editor` / `Development` profiles | 🔴 | ✔️ | Unlocks source-correlated profiling (RGP 2.7 Shader tab, RenderDoc, Nsight shader debugger) — [RGP 2.7](https://gpuopen.com/learn/radeon-developer-tool-suite-shader-source-code/) |
| T2 | Add `vkCmdBeginDebugUtilsLabelEXT` scopes per dispatch | 🔴 | ✔️ | Profilers currently show anonymous dispatches (0 label sites). Cheapest possible profiling win |
| T3 | Specialization constants (`[[vk::constant_id(n)]]` or per-variant `-D`) for `EngineMode`, `DebugMode == 0`, GI tier | 🔴 | 🚩 | Dead-branch elimination at pipeline creation; shrinks the mega-kernel; mitigates [Slang #14752](https://github.com/shader-slang/slang/issues/14752) (unbounded inlining → multi-second `vkCreateComputePipelines`). 0 `VkSpecializationMapEntry` uses today |
| T4 | Evaluate `-profile spirv_1_6` | 🚩 | ✔️ | Vulkan 1.3 ⟹ SPIR-V 1.6; `discard` becomes `OpDemoteToHelperInvocation` (49 sites, keeps helper lanes for derivatives) — [Slang SPIR-V guide](https://shader-slang.org/slang/user-guide/spirv-target-specific.html). Confirm ray-query shaders already compile at `>= 1.4` today |
| T5 | Post-`slangc` `spirv-opt --eliminate-dead-branches --eliminate-dead-code-aggressive` after spec-const freeze | 🚩 | 🚩 | Recipe from the #14752 thread (1.6 M → 420 k words, 124 s → 13 s `vkCreateComputePipelines`) |
| T6 | Offline RGA (Radeon GPU Analyzer) ISA + VGPR / scratch report per `.spv` in CI | 🔴 | ✔️ | Makes "scratch spill" (fixed in `4209ab6`) a measured regression gate without a GPU |
| T7 | `spirv-dis` instruction-count diff on every shader change | 🚩 | ✔️ | Regression gate: count may not grow without a measured win |
| T8 | Persist `VkPipelineCache` to disk | 🚩 | ✔️ | Removes cold-start compile stalls (T5 in §5) |
| T9 | Consider `-fvk-use-scalar-layout` for the 2912 B UBO | ✔️ | 🚩 | Can remove `float3` 16-B padding; must be mirrored in C++ offsets |
| T10 | `slangc -warnings-as-errors` + `-fspv-reflect` in CI | ✔️ | ✔️ | Catch unused bindings / layout drift early |

---

## 🔍 10. Step ③ / ⑧ — Measurement, Debugging, Verification Toolkit

| Tool | Reveals | Hook required | Platform | Source |
| :--- | :--- | :--- | :--- | :--- |
| **RenderDoc 1.28** | Frame capture, compute dispatch contents, pixel history, resource viewer | `VK_EXT_debug_utils` labels (T2) | All | [Vulkan 1.4 support, 2026](https://shop.bottegadelsarto.com/opinion/gpu-diagnostic-tools-for-developers-comparison-537560) |
| **AMD Radeon GPU Profiler 2.7** | Per-dispatch timing, VGPR / LDS occupancy limiters, ISA ↔ source side-by-side, **Average active lanes** divergence column, pure-compute Vulkan captures via RDP CLI | `-g` (T1) + labels (T2) | RDNA (RX 9060 XT ✔️) | [GPUOpen RDTS 2026-06](https://gpuopen.com/learn/radeon-developer-tool-suite-shader-source-code/) · [RGP releases](https://github.com/GPUOpen-Tools/radeon_gpu_profiler/releases) |
| **Radeon GPU Analyzer (RGA)** | Offline ISA, VGPR / SGPR / LDS / **scratch** per kernel from `.spv` — no GPU | none | AMD | Same suite |
| **Nsight Graphics 2026.1** | GPU Trace of a capture replay, live shader edit → re-trace, shader debugger with data tips, header-only SDK (beta) | labels | NVIDIA | [Release notes](https://developer.nvidia.com/nsight-graphics/getting-started/release-note-v2026.1) |
| **Timestamp queries** | GPU time per dispatch region | ✔️ present in `VulkanWorldRenderSequence` — extend to every labelled region | All | `VK_EXT_calibrated_timestamps` for CPU/GPU alignment |
| **GPU-assisted validation** | Out-of-bounds descriptor / index access in compute (the "null descriptors" class fixed in `4209ab6`) | `VK_VALIDATION_FEATURE_ENABLE_GPU_ASSISTED_EXT` | All | Vulkan validation layers (0 hooks today) |
| **`spirv-dis` / `spirv-opt`** | Instruction mix, SFU / DIV / barrier counts, size | none | All | Khronos SPIRV-Tools |
| **Slang `-target cpp`** | Deterministic CPU twin of a kernel for A/B refactor verification | none | All | ✔️ already used for `CloudCompute.slang` |
| **NVIDIA Advanced API Performance** | Reference rules: wave intrinsics over shared memory, group-ID swizzling for L2, 8×8 / 16×16 groups, gather instructions, structured over raw buffers | — | — | [NVIDIA developer blog](https://developer.nvidia.com/blog/advanced-api-performance-shaders/) |

**Verification order per change**: compile → `spirv-dis` count → code-identical (comment-only) or pixel gate
(`<= 0.05`) → timing (timestamp / RGP) → report row → commit + push.

---

## ✔️ 11. Session Checklist (Run Every Time)

1. Read `CLAUDE.md` §1, this document, and the audit report's progress table.
2. `git status` clean · branch is the session branch · `git pull` if behind.
3. Run both scanners; paste the current top-of-ledger numbers into the report §3 (replace, do not append).
4. Choose **one** file and **one** loop step (② ④ ⑤ ⑥ ⑦). Record the baseline per step ③.
5. Apply. Comment-only ⇒ strip-comments diff must be identical. Refactor ⇒ compile + pixel gate + timing.
6. Re-run `AuditShaderNumericLiterals.py`; update the report §6 progress table (`Annotated` ↑, `Magic` ↓).
7. Rebuild `Documentation/Plans/MarkdownStudioViewer.html` (`python3 Automation/BuildMarkdownViewer.py`).
8. `git add` · `git commit` · `git push origin <session-branch>`. Chat reply: 1–3 lines pointing at the report.

---

## 🔍 12. External References (consulted 2026-12-01)

| Topic | Reference |
| :--- | :--- |
| Slang SPIR-V target options, `-O` levels, `discard` → `OpKill` vs `OpDemoteToHelperInvocation` | <https://shader-slang.org/slang/user-guide/spirv-target-specific.html> |
| Slang unbounded inlining at `-O1`+ and its `vkCreateComputePipelines` cost | <https://github.com/shader-slang/slang/issues/14752> |
| `slangc` layout flags (`-fvk-use-*-layout`, `-fvk-*-shift`, `-fp-mode`, `-fspv-reflect`) | <https://manpages.ubuntu.com/manpages/stonking/man1/slangc.1.html> |
| NVIDIA shader performance rules (waves, swizzling, group sizes, gather, push constants) | <https://developer.nvidia.com/blog/advanced-api-performance-shaders/> |
| Vulkan guide: HLSL/Vulkan performance, subgroup ops, precision | <https://docs.vulkan.org/guide/latest/hlsl.html> · <https://docs.vulkan.org/guide/latest/embedded_programming.html> |
| Memory hierarchy, shared-memory tiling, subgroup shuffles, async compute | <https://docs.vulkan.org/tutorial/latest/ML_Inference/Debugging_and_Performance/05_optimization_techniques.html> |
| AMD RDTS 2026 (RGP 2.7 source view, divergence column, RDP CLI) | <https://gpuopen.com/learn/radeon-developer-tool-suite-shader-source-code/> |
| Nsight Graphics 2026.1 (GPU Trace on replay, shader editor, SDK) | <https://developer.nvidia.com/nsight-graphics/getting-started/release-note-v2026.1> |
