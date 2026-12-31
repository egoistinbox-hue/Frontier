# `Exhibits/DrylandFlora/`

> **TL;DR**: Validates and exports `Engine/GeometrySpace/Procedural/DrylandFlora/`, the unified catalogue of 202 dryland species and bananas.

| File | Purpose |
| :--- | :--- |
| `Code/DrylandFloraValidation.cpp` | Edge audit, finite numbers, unit normals, determinism and the engine's own `PolygonNetwork` for every species |
| `Code/DrylandFloraWebExchange.cpp` | Plain C exports for the browser |
| `Web/BuildFloraModule.sh` | Compiles the module with WASI SDK 25 |

```bash
cmake --build Build/Editor --target DrylandFloraValidation
DrylandFloraValidation                 # all species, five settings each
DrylandFloraValidation 40 20           # species 40 to 59
DrylandFloraValidation 0 202 swift     # leaves out the two dense tiers
WASI_SDK_PATH=/opt/wasi-sdk Exhibits/DrylandFlora/Web/BuildFloraModule.sh flora.wasm
```
