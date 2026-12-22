#!/usr/bin/env bash
set -euo pipefail

FRONTIER_REF="${1:-/tmp/frontier-ref}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="/tmp/modular_worlds_microtest_build"

mkdir -p "${BUILD_DIR}"

echo "Compiling unmodified Frontier reference modules from: ${FRONTIER_REF}"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/WorldPartition/RegionCatalogue.cpp"         -o "${BUILD_DIR}/RegionCatalogue.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/WorldPartition/WorldPartitionDivision.cpp"  -o "${BUILD_DIR}/WorldPartitionDivision.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/WorldPartition/RegionReplication.cpp"       -o "${BUILD_DIR}/RegionReplication.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/WorldPartition/WorldBundleTransition.cpp"   -o "${BUILD_DIR}/WorldBundleTransition.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/World/PortalProjection.cpp"                 -o "${BUILD_DIR}/PortalProjection.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/World/WorldSceneSyncAdapter.cpp"            -o "${BUILD_DIR}/WorldSceneSyncAdapter.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/NetworkingSpace/DifferentialWorldEncoder.cpp" -o "${BUILD_DIR}/DifferentialWorldEncoder.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/ColourSpace/TransferFunction.cpp"                  -o "${BUILD_DIR}/TransferFunction.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/MaterialSpace/SurfaceMaterial.cpp"                 -o "${BUILD_DIR}/SurfaceMaterial.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/MaterialSpace/CompactMaterialRegister.cpp"         -o "${BUILD_DIR}/CompactMaterialRegister.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/NetworkingSpace/PacketSerializer.cpp"              -o "${BUILD_DIR}/PacketSerializer.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/GeometricRaster/Atmosphere/CelestialEphemerisSolver.cpp" -o "${BUILD_DIR}/CelestialEphemerisSolver.o"
g++ -std=c++20 -O2 -I"${FRONTIER_REF}" -c "${FRONTIER_REF}/Engine/GeometricRaster/Atmosphere/AtmosphericSkySequence.cpp"   -o "${BUILD_DIR}/AtmosphericSkySequence.o"

echo "Compiling isolated micro-test harness..."
g++ -std=c++20 -O2 -Wall -Wextra -I"${FRONTIER_REF}" \
    "${SCRIPT_DIR}/modular_worlds_microtest.cpp" \
    "${BUILD_DIR}/RegionCatalogue.o" \
    "${BUILD_DIR}/WorldPartitionDivision.o" \
    "${BUILD_DIR}/RegionReplication.o" \
    "${BUILD_DIR}/WorldBundleTransition.o" \
    "${BUILD_DIR}/PortalProjection.o" \
    "${BUILD_DIR}/WorldSceneSyncAdapter.o" \
    "${BUILD_DIR}/DifferentialWorldEncoder.o" \
    "${BUILD_DIR}/TransferFunction.o" \
    "${BUILD_DIR}/SurfaceMaterial.o" \
    "${BUILD_DIR}/CompactMaterialRegister.o" \
    "${BUILD_DIR}/PacketSerializer.o" \
    "${BUILD_DIR}/CelestialEphemerisSolver.o" \
    "${BUILD_DIR}/AtmosphericSkySequence.o" \
    -lm -o "${BUILD_DIR}/modular_worlds_microtest"

echo "Running micro-test suite..."
"${BUILD_DIR}/modular_worlds_microtest" | tee "${SCRIPT_DIR}/run_output.txt"
