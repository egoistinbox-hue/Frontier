#!/usr/bin/env bash
# Compiles the SolidArc modelling kernel into a headless static archive.
#
# The kernel is vendored under kernel/ so the asset pipeline is reproducible without cloning
# the whole Frontier engine. Only the translation units the sketcher document layer actually
# references are compiled (plus the same set the container codec links against).
#
# Usage: ./build_kernel.sh [output-directory]
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="${1:-$HERE/build}"
CXX="${CXX:-g++}"
CXXFLAGS="${CXXFLAGS:--std=c++20 -O2 -fno-fast-math -Wno-unused-parameter}"
JOBS="${JOBS:-$(nproc 2>/dev/null || echo 2)}"

DEPENDENCIES="$HERE/dependencies"
mkdir -p "$OUT/obj"

INCLUDE_FLAGS="-I$HERE/kernel -I$DEPENDENCIES/tomlplusplus -I$DEPENDENCIES/stb -I$DEPENDENCIES/zstd/lib"

# Kernel domain roots: every translation unit below these is part of the modelling surface.
ROOTS=(
    Engine/GeometrySpace
    Engine/DistanceFieldSpace
    Engine/Constants
    Engine/ColourSpace
)

# Workspace and codec roots: only the units the document layer and container codec resolve.
EXPLICIT=(
    Engine/Workspaces/ParametricSketcher/Document/SketcherBlendDecoder.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherCurveImport.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherDocument.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherDocumentCodec.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherDrawingSheet.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherExchange.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherImagePlane.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherKnife.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherMatcap.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherMeasurement.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherReferenceSurface.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherScene.cpp
    Engine/Workspaces/ParametricSketcher/Document/SketcherSpecimen.cpp
    Engine/Workspaces/Revision/ContentRegion.cpp
    Engine/Workspaces/Revision/CursorResolution.cpp
    Engine/Workspaces/Revision/NonLinearHistory.cpp
    Engine/Workspaces/Revision/OperationRecorder.cpp
    Engine/Workspaces/Revision/RevisionExtension.cpp
    Engine/Workspaces/Revision/RevisionTracker.cpp
    Engine/Codecs/GeometryCodec.cpp
    Engine/Codecs/ImageCodec.cpp
    Engine/Codecs/RevisionCodec.cpp
    Engine/Codecs/SpaceContainerCodec.cpp
    Engine/Codecs/SolidArcContainerCodec.cpp
    Engine/Serialization/Container/AtomicFileWriter.cpp
    Engine/Serialization/Container/DocumentContainerCodec.cpp
    Engine/Serialization/Container/MemoryMappedFileView.cpp
    Engine/Serialization/Container/SuffixRegistry.cpp
    Engine/Serialization/DependencyOrder/ContentHashCalculator.cpp
    Engine/SpatialAcceleration/ClusterPyramid.cpp
    Engine/SpatialAcceleration/WideBoundingTree.cpp
    Engine/Threading/Sync/ThreadProgressionTracker.cpp
    Engine/Threading/Tasks/ExecutionChannels.cpp
    Engine/Threading/Tasks/TaskChannel.cpp
    Engine/Threading/Threads/Streaming/AssetStreamThread.cpp
    Engine/GeometrySpace/Network/PolygonNetwork.cpp
)

SOURCES=()
while IFS= read -r file; do SOURCES+=("$file"); done < <(cd "$HERE/kernel" && find "${ROOTS[@]}" -name '*.cpp' | sort)
SOURCES+=("${EXPLICIT[@]}")

compile_one()
{
    local source="$1" object
    object="$OUT/obj/$(printf '%s' "$source" | tr '/' '_').o"
    if [ -f "$object" ] && [ "$object" -nt "$HERE/kernel/$source" ]; then return 0; fi
    if ! "$CXX" $CXXFLAGS $INCLUDE_FLAGS -c "$HERE/kernel/$source" -o "$object" 2> "$object.log"; then
        echo "FAILED: $source" >&2
        head -20 "$object.log" >&2
        return 1
    fi
    rm -f "$object.log"
    return 0
}
export -f compile_one
export OUT CXX CXXFLAGS HERE INCLUDE_FLAGS
printf '%s\n' "${SOURCES[@]}" | xargs -P "$JOBS" -I{} bash -c 'compile_one "$@"' _ {}

rm -f "$OUT/libSolidArcKernel.a"
ar rcs "$OUT/libSolidArcKernel.a" "$OUT"/obj/*.o
echo "kernel archive: $OUT/libSolidArcKernel.a"
