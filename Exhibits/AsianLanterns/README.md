# `Exhibits/AsianLanterns/` — validation and proofs of the lantern generators

**Claim.** All 28 lanterns in `Engine/GeometrySpace/Procedural/EastAsian/Lantern/` hold together through surfaces that touch, and the foundation beneath them raises a building without changes.

| | |
| :--- | :--- |
| Revision | Built against `292ab3bbfe0ab816a2d53bb52147a1f51b4426ba` |
| Environment | Debian 12, GCC 12.2, `-std=c++20 -O2`, two cores, no graphics device |
| Reference | `Experimental/LanternRegister/` (web demo) |

---

## Files

| File | Purpose |
| :--- | :--- |
| `Code/AsianLanternsValidation.cpp` | Contact audit of every lantern over several seeds, determinism, rejection checks, pavilion bay |
| `Code/LanternRegistryValidation.cpp` | Registers all lanterns beside the built-in generators and converts them to `PolygonNetwork`. Needs the engine library |
| `Code/PavilionProof.{h,cpp}` | A 4 m pavilion bay made only from foundation calls |
| `Code/LanternPortraitTracer.{h,cpp}` | CPU ray tracer: light through skins, soft shadows, moonlight, lens glare |
| `Code/LanternPortraitLaunch.cpp` | Command line tool that writes the proofs with `LosslessPngEncoder` |
| `CMakeLists.txt`, `AsianLanternSources.cmake` | Stand-alone build without the rest of the engine |
| `Images/` | Proofs written by the tool above |

## Reproduction

```bash
cmake -S Exhibits/AsianLanterns -B Build/AsianLanterns -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build Build/AsianLanterns
./Build/AsianLanterns/AsianLanternsValidation 6                       # seeds per lantern
./Build/AsianLanterns/AsianLanternPortrait all Images 3 480 640 3     # token, output, seed, width, height, samples per edge
./Build/AsianLanterns/AsianLanternPortrait pavilion Images/pavilion.png 1 1440 960 3
```

The root `CMakeLists.txt` declares the same targets plus `LanternRegistryValidation`, all outside the default build.

## Results

`AsianLanternsValidation 6` → **PASSED: 168 of 168 lanterns, 0 failing checks**. Pavilion bay: 87 parts, 53.2 t, passing for 3 of 3 seeds.

Parts, triangles and mass are averages over the seeds.

| Lantern | Support | Seeds passed | Parts | Triangles | Mass [kg] |
| :--- | :--- | :---: | ---: | ---: | ---: |
| `hex` | hanging | 6 / 6 | 203 | 198,907 | 5.7 |
| `spined` | hanging | 6 / 6 | 191 | 207,058 | 8.7 |
| `octagon` | hanging | 6 / 6 | 206 | 97,016 | 5.8 |
| `ribbed` | hanging | 6 / 6 | 185 | 95,046 | 4.3 |
| `horn` | hanging | 6 / 6 | 36 | 55,558 | 11.3 |
| `fangsheng` | hanging | 6 / 6 | 151 | 70,186 | 2.6 |
| `pagoda` | hanging | 6 / 6 | 692 | 422,902 | 16.4 |
| `mother` | hanging | 6 / 6 | 344 | 192,179 | 5.5 |
| `canopy` | hanging | 6 / 6 | 134 | 78,228 | 2.6 |
| `zoumadeng` | hanging | 6 / 6 | 61 | 50,131 | 1.2 |
| `lotus` | hanging | 6 / 6 | 46 | 57,064 | 6.8 |
| `kiriko` | hanging | 6 / 6 | 100 | 41,982 | 0.8 |
| `cheongsa` | hanging | 6 / 6 | 30 | 62,337 | 3.3 |
| `gate` | hanging | 6 / 6 | 58 | 29,278 | 1.9 |
| `fish` | hanging | 6 / 6 | 36 | 43,426 | 0.4 |
| `hoian` | hanging | 6 / 6 | 29 | 36,791 | 0.6 |
| `chochin` | hanging | 6 / 6 | 17 | 35,744 | 1.5 |
| `gifu` | hanging | 6 / 6 | 14 | 45,242 | 1.4 |
| `string` | hanging | 6 / 6 | 183 | 70,412 | 3.1 |
| `bracket` | wall | 6 / 6 | 76 | 101,674 | 8.8 |
| `oriel` | wall | 6 / 6 | 84 | 60,313 | 18.7 |
| `tsuridoro` | hanging | 6 / 6 | 71 | 91,424 | 4.1 |
| `road` | standing | 6 / 6 | 163 | 141,256 | 323.5 |
| `imperial` | standing | 6 / 6 | 128 | 139,126 | 677.7 |
| `mast` | standing | 6 / 6 | 161 | 62,436 | 265.6 |
| `dragonmast` | standing | 6 / 6 | 100 | 142,010 | 366.9 |
| `kasuga` | standing | 6 / 6 | 42 | 23,340 | 387.9 |
| `tsuji` | standing | 6 / 6 | 54 | 6,307 | 41.7 |

`LanternRegistryValidation`: 28 of 28 generators accepted beside 314 built-in ones, repeated registration refused, 28 of 28 converted and placed at their support.

| Rejection check | Reported as |
| :--- | :--- |
| Bell added in empty air | Detached component |
| Hanging ring moved 40 cm | Every part of the lantern below it detached |
| One part mirrored | Surface faces inward |
| Weight added on one side | Hangs out of plumb |

**Existing generators are unchanged.** 320 Shanty and storeroom buildings (8 programmes, 40 seeds) were built before and after this change. Points, normals, pigments, triangles, joint categories and masses hash to the same number, `f5994704d28080e2`, with the same 317 of 320 passing.

## Images

| Image | Shows |
| :--- | :--- |
| `Images/01-lantern-register.png` | All 28 lanterns from C++, seed 3 |
| `Images/02-pavilion-bay.png` | Pavilion bay with generated lanterns hung in it |
| `Images/03-browser-beside-engine.png` | Web demo beside C++, same designs |

## Limits

- The C++ lanterns follow the web designs in construction, proportion and seeded ranges. They are not vertex-for-vertex copies, and equal seeds do not give equal lanterns.
- They are lighter than the web versions: about 6,000 to 423,000 triangles against 0.1 to 1.7 million.
- No swinging, no film grade, no `.slang` work. The proofs come from the CPU tracer here, not from the engine's renderer.
- Built with GCC on Linux only. MSVC, Clang and Android were not tried.
- The full engine was not built. The adapter was run against the real registry and `PolygonNetwork`, with unrelated flora libraries left out of the link.
