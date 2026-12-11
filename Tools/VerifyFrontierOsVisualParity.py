#!/usr/bin/env python3
"""
Mandatory Visual 1:1 Check Gate for FrontierOS C++20 + .slang HMI replacement.
Compares Ground-Truth HTML Reference PNGs (Saved/VisualGate/Reference/ref_<id>.png)
against C++ Rendered PNGs (Saved/VisualGate/AfterCpp/cpp_<id>.png) and generates
3-panel side-by-side diff sheets (diff_<id>.png) for mandatory visual inspection.
"""

import argparse
import os
import sys
from pathlib import Path

sys.path.insert(0, '/tmp/visgate_py')
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def compute_ssim(a: np.ndarray, b: np.ndarray) -> float:
    # Fast global luminance SSIM
    lum_a = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    lum_b = 0.2126 * b[..., 0] + 0.7152 * b[..., 1] + 0.0722 * b[..., 2]
    c1 = (0.01 * 255.0) ** 2
    c2 = (0.03 * 255.0) ** 2
    mu_a = float(np.mean(lum_a))
    mu_b = float(np.mean(lum_b))
    var_a = float(np.var(lum_a))
    var_b = float(np.var(lum_b))
    cov = float(np.mean((lum_a - mu_a) * (lum_b - mu_b)))
    num = (2.0 * mu_a * mu_b + c1) * (2.0 * cov + c2)
    den = (mu_a ** 2 + mu_b ** 2 + c1) * (var_a + var_b + c2)
    return num / max(den, 1e-8)


def compare_images(ref_path: Path, cpp_path: Path, diff_path: Path):
    ref_img = Image.open(ref_path).convert('RGB')
    cpp_img = Image.open(cpp_path).convert('RGB')
    if cpp_img.size != ref_img.size:
        cpp_img = cpp_img.resize(ref_img.size, Image.Resampling.BILINEAR)

    a = np.asarray(ref_img, dtype=np.float32)
    b = np.asarray(cpp_img, dtype=np.float32)
    delta = np.abs(a - b)
    rmse = float(np.sqrt(np.mean(delta ** 2)))
    mae = float(np.mean(delta))
    ssim = compute_ssim(a, b)

    # 8x6 regional max RMSE to detect localized layout or missing-widget divergences
    h, w, _ = a.shape
    gh, gw = h // 6, w // 8
    max_tile_rmse = 0.0
    for gy in range(6):
        for gx in range(8):
            tile = delta[gy * gh:(gy + 1) * gh, gx * gw:(gx + 1) * gw]
            t_rmse = float(np.sqrt(np.mean(tile ** 2)))
            if t_rmse > max_tile_rmse:
                max_tile_rmse = t_rmse

    amp = np.clip(delta * 4.0, 0, 255).astype(np.uint8)
    amp_img = Image.fromarray(amp, mode='RGB')

    # Side-by-side 3-panel sheet (scaled to 640x360 each -> 1920x420 sheet)
    pw, ph = 640, 360
    sheet = Image.new('RGB', (pw * 3, ph + 56), (14, 15, 18))
    sheet.paste(ref_img.resize((pw, ph), Image.Resampling.LANCZOS), (0, 56))
    sheet.paste(cpp_img.resize((pw, ph), Image.Resampling.LANCZOS), (pw, 56))
    sheet.paste(amp_img.resize((pw, ph), Image.Resampling.LANCZOS), (pw * 2, 56))

    draw = ImageDraw.Draw(sheet)
    header = (
        f"{ref_path.stem.replace('ref_', '')}   |   "
        f"SSIM={ssim:.4f}   RMSE={rmse:.2f}   MAE={mae:.2f}   MaxTileRMSE={max_tile_rmse:.2f}"
    )
    draw.text((16, 12), header, fill=(240, 242, 246))
    draw.text((16, 34), "HTML Reference (arena/5d73d190-frontier)", fill=(130, 190, 255))
    draw.text((pw + 16, 34), "C++ .slang Output", fill=(130, 240, 175))
    draw.text((pw * 2 + 16, 34), "4x Amplified Pixel Diff", fill=(255, 140, 140))

    diff_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(diff_path)
    return ssim, rmse, mae, max_tile_rmse


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ref-dir', default='Saved/VisualGate/Reference')
    ap.add_argument('--cpp-dir', default='Saved/VisualGate/AfterCpp')
    ap.add_argument('--diff-dir', default='Saved/VisualGate/Diffs')
    ap.add_argument('--filter', default='')
    ap.add_argument('--min-ssim', type=float, default=0.92)
    ap.add_argument('--max-rmse', type=float, default=18.0)
    args = ap.parse_args()

    ref_dir = Path(args.ref_dir)
    cpp_dir = Path(args.cpp_dir)
    diff_dir = Path(args.diff_dir)

    refs = sorted(ref_dir.glob('ref_*.png'))
    if args.filter:
        refs = [r for r in refs if args.filter in r.name]
    if not refs:
        print(f"ERROR: No reference PNGs found in {ref_dir}", file=sys.stderr)
        sys.exit(2)

    missing = []
    failed = []
    print(f"{'SCREEN':<32} {'SSIM':>8} {'RMSE':>8} {'MAE':>8} {'MAXTILE':>8}  STATUS")
    print("-" * 78)
    for r in refs:
        sid = r.stem[len('ref_'):]
        c = cpp_dir / f"cpp_{sid}.png"
        d = diff_dir / f"diff_{sid}.png"
        if not c.exists():
            missing.append(sid)
            print(f"{sid:<32} {'-':>8} {'-':>8} {'-':>8} {'-':>8}  MISSING")
            continue
        ssim, rmse, mae, max_tile = compare_images(r, c, d)
        ok = (ssim >= args.min_ssim) and (rmse <= args.max_rmse)
        status = "PASS" if ok else "DIVERGED"
        if not ok:
            failed.append(sid)
        print(f"{sid:<32} {ssim:8.4f} {rmse:8.2f} {mae:8.2f} {max_tile:8.2f}  {status}")

    print("-" * 78)
    print(f"Total={len(refs)}  Missing={len(missing)}  Diverged={len(failed)}")
    if missing or failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
