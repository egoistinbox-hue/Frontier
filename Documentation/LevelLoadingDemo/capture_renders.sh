#!/usr/bin/env bash
# Captures fresh AutoSpace renders (SwiftShader software Vulkan) for the demo page.
# Budget note: SwiftShader surfel costs ~10 s/frame at 640x360 on this 2-core sandbox
# and 720p presentation faults in SwiftShader here, so runs stay at 360p with modest
# frame counts (the surfel warm-up bake provides most indirect light by frame 1).
# Usage: capture_renders.sh <path-to-AutoSpace-binary>
set -u
BIN="${1:?usage: capture_renders.sh <AutoSpace binary>}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/Documentation/LevelLoadingDemo/assets"
mkdir -p "$OUT"

export VK_ICD_FILENAMES="$ROOT/ExternalPackages/VulkanCompute/SwiftShader/vk_swiftshader_icd.json"

run() { # name lobby engine preset frames w h
  local name="$1" lobby="$2" engine="$3" preset="$4" frames="$5" w="$6" h="$7"
  echo "=== $name lobby=$lobby engine=$engine preset=$preset frames=$frames ${w}x${h}" | tee -a "$OUT/capture.log"
  timeout 1200 "$BIN" --headless --fluid=off --lobby="$lobby" --render-engine="$engine" \
    --camera-preset="$preset" --frames="$frames" --width="$w" --height="$h" \
    --screenshot="$OUT/$name.png" >> "$OUT/capture.log" 2>&1
  echo "exit=$? $name" | tee -a "$OUT/capture.log"
}

# Hero shots: every lobby, Surfel GI.
for i in 1 2 3 4; do
  run "hero_lobby${i}_surfel" "$i" surfel 0 26 640 360
done
# Direct-lighting comparison on the largest lobby.
run "hero_lobby1_pbr" 1 pbr 0 8 640 360

# Temporal convergence sequence (same view, growing frame counts).
for f in 3 8 15 26 40; do
  run "conv_f${f}" 2 surfel 0 "$f" 640 360
done

# Extra camera presets of lobby 1 (stills; shown as a grid).
for p in 1 3 5; do
  run "tour_p${p}" 1 surfel "$p" 18 640 360
done

echo "DONE" | tee -a "$OUT/capture.log"
ls -la "$OUT"
