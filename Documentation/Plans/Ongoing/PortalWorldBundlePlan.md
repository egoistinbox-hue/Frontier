# Portal-Swapped WorldBundle & Non-Blocking Streaming Plan

Active plan for portal-driven world streaming: **1 visible world + 1 prefetch** on a client, **union of peer-occupied levels** on a
host, with a hard per-frame upload budget so neither case can freeze the window.

Branch: `arena/e6fa901f-frontier` → supersedes the descriptive draft that landed in `16b2c3b4`.

## 0. Status of the previous landing (`16b2c3b4`, +4,900 lines)

Audited this pass. The partition vocabulary and the validation suites are sound; the *loading* claim was not.

| # | Finding | Evidence |
| - | ------- | -------- |
| 1 | `Engine/WorldPartition/*` is referenced by **nothing outside its own folder** | `grep -rn WorldPartition` over the tree returns only `Engine/WorldPartition/` and `Exhibits/WorldPartition/` |
| 2 | It had **no CMake target**, so the engine never compiled or linked it | `CMakeLists.txt` contained zero `WorldPartition` matches |
| 3 | The "Exact Wiring Targets" table pointed at files that **do not exist on this branch** (`RuntimeWorldHost.h`, `LobbyLifecycle.cpp`, `SurfelGiRasterization.cpp`, `SharedAccelerationRepository.cpp`, `Projects/AutoSpace/...`) | `git ls-tree -r` finds 0 matches for any of them |
| 4 | `WorldLoadBenchmark` timed **file copies of synthetic blobs**, not a scene load: 2 MiB in 0.22 ms, "RAM hit" reading two bytes | `Exhibits/WorldPartition/Code/WorldLoadBenchmark.cpp` never decodes, uploads, compiles a PSO or waits on a fence |
| 5 | Deferred reclaim compared a **transition ordinal** against a **GPU timeline value** (`RetireAfterTimelineTick = TransitionSequence + 2`) | `WorldBundleTransition.cpp`, `ExecuteAtomicSwap()` |
| 6 | `ApplyReplicatedDirective()` **forged the fence**: it passed the deadline to itself as proof the deadline had passed | `CompleteDeferredReclaim(RetireAfterTimelineTick, …)` inside the prefetch-hint path |
| 7 | The atomic swap had **no readiness concept**, so a half-streamed world could be promoted | `ExecuteAtomicSwap()` only checked that a prefetch had been *requested* |

Items 5–7 are fixed in this branch and covered by regression checks in `Exhibits/WorldPartition/Code/PortalTransitionValidation.cpp`
(81 checks, was 59). Items 1–4 are fixed by this plan: the partition library now has a CMake target, and the freeze itself is
addressed by the new `Engine/Streaming` runtime, which is what the frame loop actually calls.

## 1. Why the application froze for 10–20 s

The freeze was never caused by the *amount* of data. It was caused by **who loaded it**: the thread that pumps the window.
Everything below ran inside one frame:

```text
frame N ── read pack (blocking) ── decode BCn ── create buffer/image ── update descriptors
        ── create PSOs (no cache) ── submit + wait on fence, per object ── bake GI ── present
```

* The message pump is starved for the whole duration → the OS paints **"Not Responding"** after 5 s.
* Every per-object submit/fence pair adds driver latency that no CPU can hide.
* Returning to a visited level re-baked the same GI because the cache was purged on switch.

Streaming does not make the bytes arrive faster; it **moves the work off the frame thread and caps what lands on it**.

## 2. The runtime that fixes it — `Engine/Streaming/SceneStreamingRuntime`

```text
 loader threads (N)                    staging ring                 frame thread (bounded)
 ─────────────────                    ─────────────                 ───────────────────────
 read slice ─► decode slice ─► ReadyQueue.push ──► Tick(): pop ≤ MaxChunksCommittingPerFrame
                                                   and stop at MaxCommitMillisecondsPerFrame
                                                   → UploadChunk() (batched copy)
                                                   → PromoteStagedWorlds() when all slices committed
```

| Rule | Field | Default |
| ---- | ----- | ------- |
| Main-thread upload ceiling per frame | `MaxCommitMillisecondsPerFrame` | 2.0 ms |
| Byte ceiling per frame | `MaxUploadBytesPerFrame` | 4 MiB |
| Slice ceiling per frame | `MaxChunksCommittingPerFrame` | 6 |
| Loader queue depth | `MaxLoaderJobsInFlight` | 6 |
| Overrun recovery (skip a commit frame after a hitch) | `OverrunRecoveryFactor` × `TargetFrameMilliseconds` | 1.6 × 16.7 ms |
| Client residency | active + one prefetch | ≤ 2 (+1 retiring) |
| Host residency | union of peer-occupied levels | `MaxResidentWorldsOnHost` (8) |

Cancellation is a **generation counter**, not a thread join: re-crossing a portal bumps the generation and every in-flight result for
the old target is dropped on arrival. No lock is ever held across I/O, decode or upload.

The gate (`CommitPortalCrossing`) never blocks. It returns `Swapped` when the target is resident, or `NotReady` and escalates the
target to `GateUrgent`; the caller keeps `PortalGateSplash` up for the remaining few hundred milliseconds. A world that is `Retiring`
but not yet reclaimed is resurrected instead of re-streamed, so walking straight back through a portal costs a pointer swap.

## 3. Server rule (listen server / dedicated)

A client may only ever see one level, so it holds one. A **host must hold every level any connected peer is inside**, otherwise the
peer's physics, AI and hit registration have nothing to run against.

```text
Peer 0 → Lobby 1      Peer 1 → Dunes 13      Peer 2 → Maze 101
Host residency = { 1, 13, 101 }            ← union, not 1 + 1
Peer 2 leaves  →  Maze 101 kept for ServerRetentionSeconds (hysteresis), then evicted if over the ceiling
```

Occupied levels are never evicted. If peer demand exceeds `MaxResidentWorldsOnHost`, the runtime reports
`HostOverSubscription` (a metric to alert on) instead of silently dropping a level a player is standing in.

## 4. Wiring into the game (the next phase)

1. Create one `SceneStreamingRuntime` at boot: `HostRole::DedicatedServer` / `ListenServer` / `StandaloneClient`, loader threads =
   `min(4, hardware_concurrency - 2)`.
2. Register every world once from the manifest (`WorldManifest`, portal apertures included).
3. Per frame, after the camera is final and **before** recording draws:
   `Runtime.Tick(NowSeconds, Camera, GpuTimelineValue, FrameSeconds)`.
   `GpuTimelineValue` is the value you last signalled/downloaded on a `VkSemaphore`/`vkGetSemaphoreCounterValue` — the same number
   you hand to `CommitPortalCrossing`.
4. On aperture overlap: `CommitPortalCrossing(TargetWorldId, Now, Fence)`. `Swapped` → show frame N+1 from the new world. `NotReady` →
   draw `PortalGateSplash`, keep calling `Tick`.
5. On a host: `ReportPeerWorld(PeerId, WorldId, Now)` on join/move/leave. That single call is what keeps the level resident.
6. Implement two small interfaces: `IWorldPayloadSource` (worker thread, must not touch the GPU) and `IGpuUploadSink` (frame thread,
   must be a bounded copy).
7. `Engine/WorldPartition` stays the metadata/replication layer (descriptors, 40 B `FPT1` directives, region deltas). It no longer
   owns loading; `SceneStreamingRuntime` does.

## 5. How this is verified

| Suite | What it proves |
| ----- | -------------- |
| `Exhibits/WorldPartition/Code/PortalTransitionValidation.cpp` | 81 checks: no sky/cloud bleed, ≤ 2 resident, prefetch readiness gate, fence-captured reclaim, hints never forge a fence |
| `Exhibits/Streaming/Code/StreamingValidation.cpp` | 40 checks: portal scoring, auto-prefetch, cancellation, budget caps, retained revisit, host peer union, over-subscription metrics |
| `Exhibits/Streaming/Code/StreamingStallBenchmark.cpp` | measures longest frame stall and time-to-destination for legacy vs streaming; writes `Exhibits/Streaming/Results/StreamingBenchmark.json` |

`PortalStreaming.html` at the repository root renders both result files with before/after animation.

**Not verified in this sandbox:** Windows MSVC, real Vulkan driver latencies, cold HDD seeks. Driver-side costs in the benchmark are
injected from documented constants and reported as a separate `modeled_ms` figure — never mixed into `measured_ms`.
