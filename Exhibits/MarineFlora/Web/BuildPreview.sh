#!/usr/bin/env bash
# Build the web preview into one HTML file. Needs WASI SDK 25, Node 20, Python 3 with Pillow, and the proof renders in Exhibits/Images/MarineFlora.
#   WASI_SDK_PATH=/opt/wasi-sdk Exhibits/MarineFlora/Web/BuildPreview.sh Docs/MarineFlora.html
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../.." && pwd)"
target="$(realpath -m "${1:?Give an output path}")"
resources="$here/Preview/src/assets"
mkdir -p "$resources"
"$here/BuildMarineModule.sh" "$resources/marine.wasm"
python3 "$here/ConvertProofs.py" "$root/Exhibits/Images/MarineFlora" "$resources/proof"
cp "$root/Documentation/Plans/MarineFloraReport.md" "$resources/report.md"
cp "$root/Exhibits/MarineFlora/Results/MarineFloraValidation.txt" "$resources/validation.txt"
git -C "$root" diff ff0128e -- Engine Exhibits/MarineFlora Documentation CMakeLists.txt Exhibits/README.md > "$resources/patch.txt" || : > "$resources/patch.txt"
cd "$here/Preview"
npm ci
npm run build
cp dist/index.html "$target"
ls -l "$target"
