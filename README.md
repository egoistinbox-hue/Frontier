# Frontier — portal streaming overhaul (staging branch)

This branch starts from `SultanAladin/Frontier @ arena/e6fa901f-frontier (592260f3)` and answers the question *"why does
changing a world freeze my game for 10–20 seconds, and is the world-partition code from the last commits doing anything?"*

## Read this first

**[`PortalStreaming.html`](PortalStreaming.html)** — the whole answer in one self-contained page: audit of the last C++
commits, the root cause of the freeze, a live side-by-side simulator (streaming vs legacy, walkable), the measured
before/after charts, and the patch with copy/download per file. No network, no dependencies; open it directly.

## What is in here

| Path | What it is |
| ---- | ---------- |
| `PortalStreaming.html` | Viewer: audit, live simulator, charts, diff viewer, wire-up guide. `results` and the patch are embedded, and it accepts a fresh `StreamingBenchmark.json` if you run the benchmark on your own machine. |
| `Patches/portal-streaming-v2.patch` | 12 files, +3 322 / −73. Applies to `arena/e6fa901f-frontier` (verified with `git apply --check`). |
| `Engine/Streaming/` | The new runtime: `StreamingTypes.h`, `SceneStreamingRuntime.{h,cpp}` — loader swarm, staging ring, per-frame upload budget, cancellable loads, portal gate, fence-captured retire, host peer-union residency, frame-stall meter. |
| `Exhibits/Streaming/Code/StreamingValidation.cpp` | 40 behavioural checks. |
| `Exhibits/Streaming/Code/StreamingStallBenchmark.cpp` | Legacy vs streaming stall measurement; writes `StreamingBenchmark.json`. |
| `Exhibits/Streaming/Results/StreamingBenchmark.json` | The measured run this page is built from. |
| `Documentation/Plans/Ongoing/PortalWorldBundlePlan.md` | Updated plan: status of the previous landing, the runtime rules, the server residency rule, the wiring steps. |

## The short version

* The last partition commits are correct in isolation but **referenced by nothing and never compiled** — they cannot be the
  cause of the slowdown, and they do not fix it.
* The freeze is work running **on the frame thread**: blocking reads, per-object submit + fence waits, per-material pipeline
  creation, GI re-bake. That is latency-bound, which is why it is 10–20 s on any PC.
* The fix is a **hard per-frame upload budget** (2 ms / 4 MiB), loader threads doing the I/O and decode, and a portal gate
  that only swaps into a world that is already resident — with a splash instead of a blocked window in the worst case.
* Client holds 1 active + 1 prefetch (+1 retiring). Host holds the **union of every level a connected peer occupies**.

## Reproduce

```bash
# 40 streaming checks
g++ -std=c++20 -O2 -Wall -Wextra -Wpedantic -Werror -pthread -I. \
  Engine/Streaming/SceneStreamingRuntime.cpp Exhibits/Streaming/Code/StreamingValidation.cpp \
  -o /tmp/StreamingValidation && /tmp/StreamingValidation

# legacy vs streaming stall benchmark (~30 s, writes the results JSON)
g++ -std=c++20 -O2 -Wall -Wextra -Wpedantic -Werror -pthread -I. \
  Engine/Streaming/SceneStreamingRuntime.cpp Exhibits/Streaming/Code/StreamingStallBenchmark.cpp \
  -o /tmp/StreamingStallBenchmark && /tmp/StreamingStallBenchmark

# 81 partition checks (needs the WorldPartition sources from the upstream branch + this patch)
```

## Honesty notes

* The machine that produced the numbers in the page has **2 cores and no GPU**. Real work (file I/O, decode, staging copies,
  frame pacing) is measured. Driver/GPU costs that cannot execute here are injected from constants printed in
  `modeled_costs_ms` and reported separately as `modeled_ms` — never folded into `measured_ms`.
* **Not verified here:** Windows MSVC, real Vulkan latencies, cold HDD seeks, in-engine visual output. The page says so too.
