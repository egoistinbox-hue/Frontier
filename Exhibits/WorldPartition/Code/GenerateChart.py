#!/usr/bin/env python3
"""Generate an SVG bar chart strictly from Exhibits/WorldPartition/Results/BenchmarkResults.json."""

import json
import math
from pathlib import Path


def main() -> None:
    results_path = Path("Exhibits/WorldPartition/Results/BenchmarkResults.json")
    data = json.loads(results_path.read_text(encoding="utf-8"))

    bars = [
        ("Naive 6-region snapshot (64x64)", data["naive_full_snapshot_bytes"], "#c9584a"),
        ("TOML manifest (6 levels + edits)", data["toml_manifest_bytes"], "#7a869a"),
        ("Genesis manifest (6 levels)", data["genesis_manifest_bytes"], "#3d7ea6"),
        ("Single-region resync", data["resync_single_region_bytes"], "#4d908e"),
        ("Single crater edit delta", data["single_crater_edit_bytes"], "#43aa8b"),
        ("Single oasis/hydrology delta", data["single_hydro_mutation_bytes"], "#52b788"),
        ("Single sun/wind delta", data["single_env_mutation_bytes"], "#74c69d"),
        ("Alignment digest pulse", data["alignment_pulse_bytes"], "#95d5b2"),
        ("Idle tick (100 ticks total)", data["idle_tick_bytes"], "#2d6a4f"),
    ]

    max_log = math.log10(max(val for _, val, _ in bars) + 1.0)
    width = 920
    height = 460
    left = 265
    bar_max = 530
    row_h = 38
    top = 92

    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">',
        '<rect width="100%" height="100%" fill="#0d1117" rx="10"/>',
        '<text x="32" y="40" fill="#e6edf3" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="20" font-weight="600">',
        'Frontier WorldPartitionDivision — Measured Wire Bytes (Log10 Scale)</text>',
        f'<text x="32" y="64" fill="#8b949e" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12">',
        f'Actual C++20 -O2 measurements · {data["passed_checks"]} PASS / {data["failed_checks"]} FAIL · ',
        f'1,024 regions × 16 observers refresh: {data["refresh_1024r_16p_us"]:.1f} µs · ',
        f'Idle delta encode: {data["idle_delta_1024r_us"]:.2f} µs · Digest: {data["host_alignment_digest_hex"]}</text>',
    ]

    # Grid ticks (1, 10, 100, 1k, 10k, 100k B)
    for exp, label in [(1, "10 B"), (2, "100 B"), (3, "1 KB"), (4, "10 KB"), (5, "100 KB")]:
        x = left + (exp / max_log) * bar_max
        lines.append(f'<line x1="{x:.1f}" y1="{top - 10}" x2="{x:.1f}" y2="{top + len(bars) * row_h}" stroke="#21262d" stroke-width="1"/>')
        lines.append(f'<text x="{x:.1f}" y="{top + len(bars) * row_h + 18}" fill="#6e7681" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11" text-anchor="middle">{label}</text>')

    for idx, (label, val, color) in enumerate(bars):
        y = top + idx * row_h
        w = 3.0 if val == 0 else max(4.0, (math.log10(val + 1.0) / max_log) * bar_max)
        lines.append(f'<text x="{left - 14}" y="{y + 18}" fill="#c9d1d9" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12" text-anchor="end">{label}</text>')
        lines.append(f'<rect x="{left}" y="{y + 4}" width="{w:.1f}" height="22" rx="4" fill="{color}"/>')
        lines.append(f'<text x="{left + w + 10:.1f}" y="{y + 19}" fill="#e6edf3" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12" font-weight="600">{val:,} B</text>')

    lines.append('</svg>')
    out_path = Path("Exhibits/WorldPartition/Images/ReplicationEfficiency.svg")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {out_path}")


if __name__ == "__main__":
    main()
