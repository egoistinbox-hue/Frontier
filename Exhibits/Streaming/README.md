# Streaming — non-blocking world residency

`Engine/Streaming/` turns world loading from "one very long frame" into "loads of very short frames".

| File | Role |
| ---- | ---- |
| `Engine/Streaming/StreamingTypes.h` | Manifests, portal links, frame budget, residency states, metrics |
| `Engine/Streaming/SceneStreamingRuntime.{h,cpp}` | Loader swarm, staging ring, budgeted commits, portal gate, fence-captured retire, host peer union, stall meter |
| `Exhibits/Streaming/Code/StreamingValidation.cpp` | 40 behavioural checks |
| `Exhibits/Streaming/Code/StreamingStallBenchmark.cpp` | Legacy vs streaming stall measurement → `Results/StreamingBenchmark.json` |

## Reproduce

```bash
g++ -std=c++20 -O2 -Wall -Wextra -Wpedantic -Werror -pthread -I. \
  Engine/Streaming/SceneStreamingRuntime.cpp \
  Exhibits/Streaming/Code/StreamingValidation.cpp \
  -o _build/StreamingValidation && ./_build/StreamingValidation

g++ -std=c++20 -O2 -Wall -Wextra -Wpedantic -Werror -pthread -I. \
  Engine/Streaming/SceneStreamingRuntime.cpp \
  Exhibits/Streaming/Code/StreamingStallBenchmark.cpp \
  -o _build/StreamingStallBenchmark && ./_build/StreamingStallBenchmark
```

Both targets are also registered in `CMakeLists.txt` (`FrontierStreaming`, `StreamingValidation`, `StreamingStallBenchmark`) so they
build and run under CTest on the Windows delivery target.

## Reading the numbers

`Results/StreamingBenchmark.json` separates two quantities that must never be added together silently:

* `measured_ms` — real work executed on the machine that ran the benchmark: file I/O, decode, staging copies, thread scheduling,
  frame pacing.
* `modeled_ms` — driver/GPU latency that a headless Linux sandbox cannot execute (`vkCreateGraphicsPipelines`, per-object
  submit/fence, image uploads, surfel bake). The constants are printed in `modeled_costs_ms` so the totals can be re-derived.

`longest_stall_ms` is the number that answers "does the application freeze": the wall-clock gap between two consecutive frames.
`frozen_frames` counts frames at or above 100 ms, which is what makes Windows paint *Not Responding*.

The viewer at the repository root (`PortalStreaming.html`) renders this file, and can re-render any other copy you drop in — so you can
run the benchmark on your own PC and see your GPU's real numbers against mine.
