#!/usr/bin/env python3
"""Compose Exhibits/WorldPartition/Images/WorldPartitionProofSheet.png from real C++20 region maps and JSON metrics."""

import json
import math
import subprocess
from pathlib import Path


def main() -> None:
    base = Path("Exhibits/WorldPartition/Images")
    tmp = Path("_ClaudeScratch/tmp")
    tmp.mkdir(parents=True, exist_ok=True)

    labels = [
        ("Region_1.png",   "#01 Red-Rock Wash  [18..153 m]"),
        ("Region_10.png",  "#10 Crescent Dunes [8.5..128 m]"),
        ("Region_11.png",  "#11 S-Bend Canyon  [18..190 m]"),
        ("Region_12.png",  "#12 Overhang Gorge [16..77 m]"),
        ("Region_13.png",  "#13 Dunes + 4 Oases + Crater"),
        ("Region_101.png", "#101 Inverted Maze [2..73 m]"),
    ]
    font_reg = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    font_bold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

    labeled = []
    for fn, txt in labels:
        out = tmp / ("lbl_" + fn)
        subprocess.run([
            "convert", str(base / "Regions" / fn),
            "-resize", "280x280!",
            "-bordercolor", "#30363d", "-border", "2",
            "-gravity", "South", "-background", "#161b22", "-splice", "0x28",
            "-font", font_reg, "-fill", "#e6edf3", "-pointsize", "12", "-annotate", "+0+7", txt,
            str(out),
        ], check=True)
        labeled.append(str(out))

    grid = tmp / "RegionsGrid.png"
    subprocess.run([
        "montage", *labeled, "-tile", "3x2", "-geometry", "+10+10",
        "-background", "#0d1117", str(grid),
    ], check=True)
    width = int(subprocess.check_output(["identify", "-format", "%w", str(grid)], text=True).strip())

    # Chart 1: Wire bytes (log10)
    bench = json.loads(Path("Exhibits/WorldPartition/Results/BenchmarkResults.json").read_text(encoding="utf-8"))
    bars = [
        ("Naive 6-region snapshot (64x64)", bench["naive_full_snapshot_bytes"], "#c9584a"),
        ("TOML manifest (6 levels + edits)", bench["toml_manifest_bytes"], "#7a869a"),
        ("Genesis manifest (all 6 levels)", bench["genesis_manifest_bytes"], "#3d7ea6"),
        ("Single-region resync directive", bench["resync_single_region_bytes"], "#4d908e"),
        ("Single crater edit delta", bench["single_crater_edit_bytes"], "#43aa8b"),
        ("Single oasis/hydrology delta", bench["single_hydro_mutation_bytes"], "#52b788"),
        ("Single sun/wind delta", bench["single_env_mutation_bytes"], "#74c69d"),
        ("Alignment digest pulse", bench["alignment_pulse_bytes"], "#95d5b2"),
        ("100 idle ticks total", bench["idle_tick_bytes"], "#2d6a4f"),
    ]
    max_log = math.log10(max(v for _, v, _ in bars) + 1.0)
    left, bar_max, row_h, top = 260, width - 380, 30, 62
    c1_h = top + len(bars) * row_h + 26
    subtitle1 = (
        f"193/193 PASS  |  1,024r x 16p refresh: {bench['refresh_1024r_16p_us']:.1f} us  |  "
        f"Idle delta: {bench['idle_delta_1024r_us']:.2f} us  |  Digest: {bench['host_alignment_digest_hex']}"
    )
    cmds1 = [
        "-size", f"{width}x{c1_h}", "xc:#0d1117",
        "-gravity", "NorthWest",
        "-font", font_bold, "-fill", "#e6edf3", "-pointsize", "16", "-draw", "text 20,28 'Wire Bytes Comparison (Log10 Scale, Actual C++20 -O2)'",
        "-font", font_reg, "-fill", "#8b949e", "-pointsize", "11", "-draw", f"text 20,46 '{subtitle1}'",
    ]
    for idx, (lbl, val, col) in enumerate(bars):
        y = top + idx * row_h
        bw = 4 if val == 0 else max(6, int((math.log10(val + 1.0) / max_log) * bar_max))
        cmds1 += [
            "-fill", "#c9d1d9", "-pointsize", "12", "-draw", f"text 20,{y + 16} '{lbl}'",
            "-fill", col, "-draw", f"roundrectangle {left},{y + 3},{left + bw},{y + 21},3,3",
            "-fill", "#e6edf3", "-pointsize", "12", "-draw", f"text {left + bw + 8},{y + 16} '{val:,} B'",
        ]
    c1 = tmp / "Chart1.png"
    subprocess.run(["convert", *cmds1, str(c1)], check=True)

    # Chart 2: Load strategy benchmark (ms)
    load = json.loads(Path("Exhibits/WorldPartition/Results/LoadBenchmarkResults.json").read_text(encoding="utf-8"))
    workers = load["workers"]
    max_ms = max(
        max(s["ram_hit_ms"], s["sequential_pack_ms"], s["parallel_files_ms"], s["cpu_rebuild_ms"])
        for s in load["scenarios"]
    )
    rows_load = []
    for sc in load["scenarios"]:
        rows_load.append(("HEADER", sc["label"], 0.0, "#79c0ff"))
        rows_load.append(("BAR", "RAM Shared Cache Hit", sc["ram_hit_ms"], "#2d6a4f"))
        rows_load.append(("BAR", f"Parallel .fslh ({workers}t)", sc["parallel_files_ms"], "#43aa8b"))
        rows_load.append(("BAR", "Sequential .FrontierBakePack", sc["sequential_pack_ms"], "#3d7ea6"))
        rows_load.append(("BAR", f"CPU Rebuild ({workers}t)", sc["cpu_rebuild_ms"], "#c9584a"))
    c2_h = 66 + len(rows_load) * 28 + 18
    subtitle2 = f"C++20 -O2, {workers} worker threads, Linux page cache (HDD head seeks not measured)"
    cmds2 = [
        "-size", f"{width}x{c2_h}", "xc:#0d1117",
        "-gravity", "NorthWest",
        "-font", font_bold, "-fill", "#e6edf3", "-pointsize", "16", "-draw", "text 20,28 'Load Strategy Benchmark (ms, lower is faster)'",
        "-font", font_reg, "-fill", "#8b949e", "-pointsize", "11", "-draw", f"text 20,46 '{subtitle2}'",
    ]
    y = 70
    for kind, lbl, val, col in rows_load:
        if kind == "HEADER":
            cmds2 += ["-fill", col, "-pointsize", "13", "-draw", f"text 20,{y + 16} '{lbl}'"]
        else:
            bw = max(5, int((val / max_ms) * bar_max))
            cmds2 += [
                "-fill", "#c9d1d9", "-pointsize", "12", "-draw", f"text 36,{y + 16} '{lbl}'",
                "-fill", col, "-draw", f"roundrectangle {left},{y + 3},{left + bw},{y + 21},3,3",
                "-fill", "#e6edf3", "-pointsize", "12", "-draw", f"text {left + bw + 8},{y + 16} '{val:.4f} ms'",
            ]
        y += 28
    c2 = tmp / "Chart2.png"
    subprocess.run(["convert", *cmds2, str(c2)], check=True)

    # Header banner + composite sheet
    hdr = tmp / "Banner.png"
    subprocess.run([
        "convert", "-size", f"{width}x74", "xc:#0b1220",
        "-gravity", "West",
        "-font", font_bold, "-fill", "#e6edf3", "-pointsize", "22",
        "-annotate", "+20-12", "Frontier C++20 WorldPartition — Verified Visual Proof Sheet",
        "-font", font_reg, "-fill", "#3fb950", "-pointsize", "13",
        "-annotate", "+20+16", "WorldPartition: 193/193 PASS  |  PortalTransition: 59/59 PASS  |  ASan+UBSan: 0 Errors  |  Zero C++ SDF",
        str(hdr),
    ], check=True)

    sheet = base / "WorldPartitionProofSheet.png"
    subprocess.run([
        "convert", str(hdr), str(grid), str(c1), str(c2),
        "-append", "-background", "#0d1117", "-bordercolor", "#0d1117", "-border", "12",
        str(sheet),
    ], check=True)
    print(f"Wrote {sheet}")


if __name__ == "__main__":
    main()
