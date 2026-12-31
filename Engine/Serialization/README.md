# `Engine/Serialization/`

> **TL;DR**: Sectioned document container codecs, memory-mapped file views, atomic writes, content hashing (`xxHash64`), and dependency-order ledgers (`23` files, wired in `CMakeLists.txt`).

---

## Subdirectories

| Directory | Files | Summary |
| :--- | :--- | :--- |
| `Codecs/` | `FormatCodecSuite.{h,cpp}`, `FormatSpecifications.h` | Shared format codec dispatch and specifications |
| `Configuration/` | `BootConfigurationLoader.{h,cpp}` | Startup/boot configuration loader |
| `Container/` | `AtomicFileWriter.{h,cpp}`, `BinaryFormatPrimitives.h`, `DocumentContainerCodec.{h,cpp}`, `MemoryMappedFileView.{h,cpp}`, `SuffixRegistry.{h,cpp}`, `TextFormatPrimitives.h` | Two-tier UTF-8 PascalCase TOML + `64 B`-aligned binary container I/O, `mmap` views, and suffix registration |
| `DependencyOrder/` | `CompiledDiskRepository.{h,cpp}`, `ContentHashCalculator.{h,cpp}`, `DependencyOrderLedger.{h,cpp}` | Content hashing, compiled disk repository, and dependency ordering |
| `Embedding/` | `InstanceContainerCodec.{h,cpp}` | Embedded instance container codec |

## Namespaces & Build

- **Namespace**: `Frontier::Serialization`
- **Build**: Built as part of `FrontierEngine` in root `CMakeLists.txt` (`19` references).
