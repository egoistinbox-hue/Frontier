#!/usr/bin/env python3
"""Generate an SVG bar chart strictly from Exhibits/WorldPartition/Results/LoadBenchmarkResults.json."""

import json
from pathlib import Path


def main() -> None:
    data = json.loads(Path("Exhibits/WorldPartition/Results/LoadBenchmarkResults.json").read_text(encoding="utf-8"))
    scenarios = data["scenarios"]
    workers = data["workers"]

    max_ms = max(
        max(s["ram_hit_ms"], s["sequential_pack_ms"], s["parallel_files_ms"], s["cpu_rebuild_ms"])
        for s in scenarios
    )
    width = 920
    height = 380
    left = 220
    bar_max = 570

    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">',
        '<rect width="100%" height="100%" fill="#0d1117" rx="10"/>',
        '<text x="32" y="38" fill="#e6edf3" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="20" font-weight="600">',
        'Frontier Load Strategy Benchmark — Measured Wall Time (ms, lower is faster)</text>',
        f'<text x="32" y="60" fill="#8b949e" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12">',
        f'C++20 -O2 · {workers} worker threads · Linux host page cache (mechanical HDD seeks NOT measured here)</text>',
    ]

    series = [
        ("ram_hit_ms", "RAM Shared Cache Hit", "#2d6a4f"),
        ("parallel_files_ms", f"Parallel .fslh ({workers} threads)", "#43aa8b"),
        ("sequential_pack_ms", "Sequential .FrontierBakePack", "#3d7ea6"),
        ("cpu_rebuild_ms", f"CPU Rebuild ({workers} threads)", "#c9584a"),
    ]

    y = 95
    for sc in scenarios:
        lines.append(f'<text x="32" y="{y}" fill="#e6edf3" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="14" font-weight="600">{sc["label"]}</text>')
        y += 14
        for key, label, color in series:
            val = sc[key]
            w = max(3.0, (val / max_ms) * bar_max)
            lines.append(f'<text x="{left - 12}" y="{y + 16}" fill="#c9d1d9" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12" text-anchor="end">{label}</text>')
            lines.append(f'<rect x="{left}" y="{y + 3}" width="{w:.1f}" height="18" rx="4" fill="{color}"/>')
            lines.append(f'<text x="{left + w + 10:.1f}" y="{y + 17}" fill="#e6edf3" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12" font-weight="600">{val:.4f} ms</text>')
            y += 26
        y += 22

    lines.append('</svg>')
    out_path = Path("Exhibits/WorldPartition/Images/LoadStrategyComparison.svg")
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {out_path}")


if __name__ == "__main__":
    main()
