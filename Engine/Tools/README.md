# `Engine/Tools/`

> **TL;DR**: Deterministic default `Content/` `.Space` repository generator and verifier (`3` files, wired in `CMakeLists.txt`).

---

## Files

| File | Purpose |
| :--- | :--- |
| `DefaultContentGenerator.h` | `GeneratedContentReport` and `DefaultContentGenerator` interface |
| `DefaultContentGenerator.cpp` | Deterministic `.Space` content generation and verification logic |
| `DefaultContentGeneratorMain.cpp` | Standalone executable entry point |

## Namespaces & Build

- **Namespace**: `Frontier::Tools`
- **Build**: Referenced in root `CMakeLists.txt` (`2` references).
