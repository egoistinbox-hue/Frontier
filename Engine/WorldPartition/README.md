# `Engine/WorldPartition/`

> **TL;DR**: Region catalogue, TOML manifests, field sampling, replication, world partition division, and portal-swapped `WorldBundleTransition` (`13` files).

---

## Files

| File | Purpose |
| :--- | :--- |
| `RegionIdentity.h` | Region identifiers and metadata |
| `RegionCatalogue.{h,cpp}` | Region catalogue storage and lookup |
| `RegionManifestToml.{h,cpp}` | TOML manifest serialization for regions |
| `RegionFieldSampler.{h,cpp}` | Spatial field sampling across regions |
| `RegionReplication.{h,cpp}` | Replicated state helpers for partitioned regions |
| `WorldPartitionDivision.{h,cpp}` | Partition division logic |
| `WorldBundleTransition.{h,cpp}` | Complete `WorldBundle` portal transition state machine (`IdleInActiveWorld`, `PrefetchingTarget`, `AtomicWorldSwap`, `DeferredReclaimPrevious`) |

## Namespaces & Build

- **Namespace**: `Frontier::WorldPartition`
- **Notes**: See `Exhibits/WorldPartition/README.md` and `Docs/ModularWorldsPortalEnvironmentsReport.md` for integration status (`WorldBundleTransition` is currently unintegrated into `AutoSpace` hot-switch paths).
