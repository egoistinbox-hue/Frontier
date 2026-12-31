#!/usr/bin/env bash
# Compile the marine flora for the browser with WASI SDK 25 or newer.
#   WASI_SDK_PATH=/opt/wasi-sdk Exhibits/MarineFlora/Web/BuildMarineModule.sh output/marine.wasm
set -euo pipefail
root="$(cd "$(dirname "$0")/../../.." && pwd)"
flora="$root/Engine/GeometrySpace/Procedural"
objects="$(mktemp -d)"
trap 'rm -rf "$objects"' EXIT
compile() { "${WASI_SDK_PATH:?Set WASI_SDK_PATH}/bin/clang++" --target=wasm32-wasip1 -std=c++20 -O3 -msimd128 -fno-exceptions -fno-rtti -DNDEBUG -I"$2" -c "$1" -o "$3/$(echo "$1" | tr '/' '_').o"; }
export -f compile
printf '%s\n' "$flora"/MarineFlora/*.cpp "$flora/DrylandFlora/Contiguous/ContiguousSurface.cpp" "$root/Engine/ColourSpace/TransferFunction.cpp" "$root/Exhibits/MarineFlora/Code/MarineFloraWebExchange.cpp" \
  | grep -v MarineGenerator | xargs -P "$(nproc)" -I{} bash -c 'compile "$1" "$2" "$3"' _ {} "$root" "$objects"
"$WASI_SDK_PATH/bin/clang++" --target=wasm32-wasip1 -mexec-model=reactor -O3 -Wl,-z,stack-size=4194304 -Wl,--max-memory=4294967296 -Wl,--strip-all "$objects"/*.o -o "${1:?Give an output path}"
ls -l "$1"
