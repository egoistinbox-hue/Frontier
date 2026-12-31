#!/usr/bin/env bash
# Builds and runs each micro test on the baseline commit, then on this checkout. Only the files under test are compiled.
set -euo pipefail

Baseline=504f5db67978d28f7ac9bb8100f1d71e2c722701
Root=$(git rev-parse --show-toplevel)
Here="$Root/Experimental/Research/RenderingPerfValidation"
Work=$(mktemp -d)
Compiler=${CXX:-g++}
Options=(-std=c++20 -O2 -Wall -Wextra)

git -C "$Root" worktree add --detach "$Work/Baseline" "$Baseline" > /dev/null
trap 'git -C "$Root" worktree remove --force "$Work/Baseline"; rm -rf "$Work"' EXIT

echo "machine:  $(uname -srm)"
echo "cpu:      $(grep -m1 'model name' /proc/cpuinfo 2> /dev/null | cut -d: -f2 || true)"
echo "compiler: $("$Compiler" --version | head -n1)"
echo "options:  ${Options[*]}"

# Label, source tree, extra compiler options
Validate()
{
    local Label=$1 Tree=$2
    shift 2
    echo "== $Label: surfel residency"
    "$Compiler" "${Options[@]}" -I "$Here/Stubs" -I "$Tree" "$Here/SurfelResidencyValidation.cpp" "$Tree/Engine/GeometricRaster/SurfelGi/ToroidalSurfelClipmap.cpp" -o "$Work/Residency"
    "$Work/Residency"
    echo "== $Label: hardware limits"
    "$Compiler" "${Options[@]}" "$@" -pthread -I "$Here/Stubs" -I "$Tree" "$Here/HostHardwareLimitValidation.cpp" "$Tree/Engine/Configuration/HostHardwareProfile.cpp" -o "$Work/Limits"
    "$Work/Limits" || echo "== $Label: some checks failed"
}

Validate baseline "$Work/Baseline"
Validate changed "$Root" -DVALIDATE_ADAPTIVE_LIMITS

echo "== surfel temporal path, both versions in one binary"
"$Compiler" "${Options[@]}" "$Here/SurfelTemporalValidation.cpp" -o "$Work/Temporal"
"$Work/Temporal"
echo "== geometry stream schedule, changed code only"
"$Compiler" "${Options[@]}" -I "$Here/Stubs" -I "$Root" "$Here/GeometryStreamValidation.cpp" -o "$Work/Stream"
"$Work/Stream"
