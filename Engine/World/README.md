# `Engine/World/`

> **TL;DR**: Contiguous Structure-of-Arrays world instance register, category instance grouping, portal projection, and scene synchronization adapter (`9` files, wired in `CMakeLists.txt`).

---

## Files

| File | Purpose |
| :--- | :--- |
| `InstanceToken.h` | Generation-checked handle identifying world instances |
| `WorldInstanceRegister.{h,cpp}` | Contiguous SoA `WorldTransformStorage` and O(1) slot recycling with `RequireRebuild` tracking |
| `CategoryInstances.{h,cpp}` | Category-grouped instance views |
| `PortalProjection.{h,cpp}` | Portal projection helpers |
| `WorldSceneSyncAdapter.{h,cpp}` | Adapter synchronizing `WorldInstanceRegister` with scene/render state |

## Namespaces & Build

- **Namespace**: `Frontier::World`
- **Build**: Built as part of `FrontierEngine` in root `CMakeLists.txt`.
