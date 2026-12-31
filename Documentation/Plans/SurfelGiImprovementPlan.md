# Task: Research, Diagnose and Improve Frontier's Surfel GI

**Status:** Queued (`2026-12-23`) — plan brief saved; research, diagnosis, implementation, and verification not yet started.  
**Repository:** https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier  
**Related Docs:** [`SurfelGiCompletionReport.md`](SurfelGiCompletionReport.md) · [`ShadowBlueNoiseRealismReport.md`](ShadowBlueNoiseRealismReport.md) · [`UnifiedLightingCppPortPlan.md`](UnifiedLightingCppPortPlan.md) · [`Engine/GeometricRaster/SurfelGi/`](../../Engine/GeometricRaster/SurfelGi/) · [`Engine/Shaders/SurfelGi/`](../../Engine/Shaders/SurfelGi/)

---

## Objective

Investigate the existing C++ Surfel GI implementation thoroughly and develop a research-backed improvement plan, followed by implementation and verification.

**Goal:** Significantly improve Surfel GI stability, visual quality, dynamic-scene support and hardware utilisation while preserving or improving current performance.

---

## Scope & Requirements

1. **Light-movement flickering:** There is considerable flickering when lights move. Investigate temporal accumulation, reprojection, surfel updates, radiance propagation, sampling and history invalidation. Identify the actual causes and eliminate flickering without introducing ghosting or excessive lag.
2. **Surfel baking and loading:** Improve per-object surfel generation, baking, persistence, caching, streaming and loading. Support runtime changes, including fractured objects, newly generated geometry, moving water surfaces and underwater environments.
3. **Dynamic geometry:** Investigate partial rebaking, incremental updates, surfel inheritance and cache invalidation so entire objects do not need to be rebaked unnecessarily.
4. **Visual quality:** Research ways to improve GI accuracy, bounce quality, indirect lighting, contact details, light transitions and temporal stability without sacrificing current rendering performance.
5. **Hardware optimisation:** We painstakingly developed the current implementation to support both GTX and RTX hardware, particularly Pascal-era GTX GPUs. The current algorithms are primarily optimised for GTX. Investigate how to better utilise RTX capabilities, including its substantially greater memory bandwidth and hardware acceleration, without abandoning the GTX path.
6. **Hardware-adaptive algorithms:** Expand `HostHardwareProfile` and related systems to select appropriate algorithms and resource budgets based on GPU architecture, memory bandwidth, VRAM, CPU capabilities, system RAM, PCIe bandwidth and available storage.
7. **Storage-aware baking:** Investigate SSD, NVMe and HDD-specific baking, caching, compression, loading and streaming strategies. HDD systems must not suffer from excessive small-file access.
8. **Research & comparison:** Research relevant papers, modern GI techniques and hardware-specific approaches. Compare alternatives before choosing implementations.
9. **Architecture preservation:** Preserve the existing architecture and working GTX optimisations. Do not replace the GI system or introduce simplified substitutes.

---

## Mandatory Verification & Honesty Gate

- Run controlled benchmarks on **GTX/Pascal** and **RTX** hardware where available.
- Compare the original implementation against improvements, measuring:
  - FPS
  - GPU pass timings
  - CPU overhead
  - Memory / bandwidth utilisation
  - Bake times
  - Loading times
  - Visual stability
- Produce comparative charts, graphs, timing breakdowns, visual captures and numerical data.
- Include test scenarios for:
  - Moving lights
  - Fracture
  - Moving water
  - Underwater environments
- Do **not** invent benchmark results, claim hardware support without testing, or present theoretical improvements as measured gains.
- Clearly distinguish **measured results**, **estimates**, and **proposed improvements**.
