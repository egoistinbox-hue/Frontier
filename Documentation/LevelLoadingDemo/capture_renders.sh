#!/usr/bin/env bash
# Captures fresh AutoSpace renders (SwiftShader software Vulkan) for the demo page.
# Usage: capture_renders.sh <path-to-AutoSpace-binary>
set -u
BIN="${1:?usage: capture_renders.sh <AutoSpace binary>}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/Documentation/LevelLoadingDemo/assets"
mkdir -p "$OUT"

export VK_ICD_FILENAMES="$ROOT/ExternalPackages/VulkanCompute/SwiftShader/vk_swiftshader_icd.json"
export FRONTIER_FLUID="${FRONTIER_FLUID:-off}"

run() { # name lobby engine preset frames w h
  local name="$1" lobby="$2" engine="$3" preset="$4" frames="$5" w="$6" h="$7"
  echo "=== $name lobby=$lobby engine=$engine preset=$preset frames=$frames ${w}x${h}"
  timeout 900 "$BIN" --headless --fluid=off --lobby="$lobby" --render-engine="$engine" \
    --camera-preset="$preset" --frames="$frames" --width="$w" --height="$h" \
    --screenshot="$OUT/$name.png" 2>&1 | tail -2
}

# Hero shots: every lobby, Surfel GI, converged.
for i in 1 2 3 4; do
  run "hero_lobby${i}_surfel" "$i" surfel 0 120 1280 720
done
# Direct-lighting comparison on the largest lobby.
run "hero_lobby1_pbr" 1 pbr 0 10 1280 720

# Temporal convergence sequence (same view, growing frame counts).
for f in 3 8 15 25 40 60 90 120; do
  run "conv_f${f}" 2 surfel 0 "$f" 800 450
done

# Camera tour of lobby 1.
for p in 0 1 2 3 4 5; do
  run "tour_p${p}" 1 surfel "$p" 90 800 450
done

echo "DONE"
ls -la "$OUT"
