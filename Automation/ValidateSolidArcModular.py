#!/usr/bin/env python3
#============================================================================================================================================
#                                                   VALIDATESOLIDARCMODULAR.PY
#============================================================================================================================================
# 🏭 Reproducible build + CPU/GPU/UI/regression gate runner for SolidArc modular & Mega-Factory precision B-rep CAD.
#
#    Full gate (default):
#      1. Schematic sync check  — BuildFactorySchematics.py --check (20 files) + BuildStudioSchematics.py --check (10 files)
#      2. CMake build (-j2)     — all 6 SolidArc / Sketcher validation binaries (bounded RAM on 4 GB workers)
#      3. Modular CPU gate      — 35 generators x 2 variants, visibility matrices, .solidarc round-trips, re-authoring
#      4. Modular GPU gate      — Vulkan/SwiftShader contact sheets (Arch 8, Shop 8, Cones 12, Factory 12) + colour deltas
#      5. Mega-Factory exhibit  — assembled Z=0 plant hall + grounding/load-path checks + mechanical close-up captures
#      6. Workspace UI gate     — Modular Library 7-chip UI + Factory/Cones/Studio dual-gate inspectors (ModCat2/3/5 / ModGen / ModToggle)
#      7. Production gate       — 12 production generators + untouched-PNG SHA-256 check vs git HEAD (no /tmp state)
#      8. Document gate         — SketcherDocumentValidation (B-rep kernel, Duplicate, blends, history, modifiers)
#      9. Container gate        — SolidArcUnifiedContainerValidation (.solidarc container codec)
#     11. Studio Set gate        — 4 Studio.* generators (BSDF/clash/contract) + assembled Z=0 soundstage STEP AP214 & close-ups
#     10. Artifact hygiene      — restores timing-only .solidarc rewrites (CompileMilliseconds) unless --keep-reauthored
#
#    Fast iteration examples:
#      python3 Automation/ValidateSolidArcModular.py --cpu-only --filter Factory. --variant 0
#      python3 Automation/ValidateSolidArcModular.py --filter Factory.            # Factory CPU + GPU sheet + close-ups
#      python3 Automation/ValidateSolidArcModular.py --skip-build                 # rerun gates without recompiling
#      python3 Automation/ValidateSolidArcModular.py --gates 6,7                   # UI + Production + artifact hygiene only

from __future__ import annotations

import argparse
from dataclasses import dataclass
import hashlib
import json
import os
from pathlib import Path
import re
import resource
import shutil
import subprocess
import sys
import time

RepositoryRoot = Path(__file__).resolve().parents[1]
BuildDir       = RepositoryRoot / "Build" / "Editor"
ReportPath     = BuildDir / "Validation" / "SolidArcModularReport.json"

# Tracked PNG directories that Modular + MegaFactory gates intentionally regenerate when precision geometry changes.
MutableImagePrefixes = (
    "Exhibits/Images/SolidArcModularComponents/",
    "Exhibits/Images/SolidArcMegaFactory/",
    "Exhibits/Images/SolidArcStudioSet/",
)

TimingLinePattern = re.compile(rb"(?m)^CompileMilliseconds\s*=.*(?:\r?\n|$)")

GateTargets = {
    3: "SolidArcModularComponentValidation",
    4: "SolidArcModularComponentValidation",
    5: "SolidArcMegaFactoryExhibit",
    6: "SketcherWorkspaceValidation",
    7: "SolidArcProductionEquipmentValidation",
    8: "SketcherDocumentValidation",
    9: "SolidArcUnifiedContainerValidation",
    11: "SolidArcStudioSetExhibit",
}

GateNames = {
    3: "3 · Modular CPU B-rep & Round-trip Gate",
    4: "4 · Modular GPU Contact Sheets & Colour Channels",
    5: "5 · Assembled Mega-Factory & Mechanical Close-Ups",
    6: "6 · Sketcher Workspace & Modular UI Gate",
    7: "7 · Production Equipment Regression Gate",
    8: "8 · Sketcher Document / Kernel Gate",
    9: "9 · Unified .solidarc Container Gate",
    11: "11 · Studio Grip & Assembled Z=0 Studio Set Gate",
}


@dataclass
class GateResult:
    Name: str
    Passed: bool
    Seconds: float
    PeakRssMb: float
    Command: list[str]
    Tail: str


def FindCmake() -> str:
    for candidate in ("/tmp/frontier-tools/bin/cmake", shutil.which("cmake") or ""):
        if candidate and Path(candidate).exists():
            return candidate
    raise SystemExit("cmake not found (checked /tmp/frontier-tools/bin/cmake and PATH)")


def GitHeadBytes(rel_path: str) -> bytes | None:
    proc = subprocess.run(["git", "show", f"HEAD:{rel_path}"], cwd=RepositoryRoot, capture_output=True)
    return proc.stdout if proc.returncode == 0 else None


def NormalizeSolidArc(data: bytes) -> bytes:
    normalized = TimingLinePattern.sub(b"CompileMilliseconds = <timing>\n", data)
    # Container pillar alignment absorbs CompileMilliseconds digit-count changes in trailing NUL padding before the
    # embedded .Space header; section ByteLength + ChecksumFnv1a64 already authenticate the payload itself.
    return re.sub(rb"\x00+(?=# Frontier Two-Tier Hybrid)", b"", normalized)


def RunGate(name: str, command: list[str], log_dir: Path, env: dict | None = None) -> GateResult:
    print(f"\n\033[1;36m▶ {name}\033[0m\n  $ {' '.join(command)}", flush=True)
    log_dir.mkdir(parents=True, exist_ok=True)
    log_path = log_dir / (re.sub(r"[^A-Za-z0-9]+", "_", name).strip("_") + ".log")
    rss_before = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss
    started = time.perf_counter()
    with log_path.open("w", encoding="utf-8", errors="replace") as log_file:
        proc = subprocess.Popen(command, cwd=RepositoryRoot, stdout=log_file, stderr=subprocess.STDOUT, env=env)
        # Stream key progress lines live so long precision B-rep sweeps never look hung.
        tail_lines: list[str] = []
        rc = proc.wait()
    seconds = time.perf_counter() - started
    text = log_path.read_text(encoding="utf-8", errors="replace")
    tail_lines = [ln for ln in text.splitlines() if ln.strip()]
    for ln in tail_lines:
        if any(tok in ln for tok in ("Build failure", "Unsound", "PASSED", "FAILED", "Factory.", "error:", "Assertion")):
            print("  " + ln[:220], flush=True)
    if not any("PASSED" in ln for ln in tail_lines[-4:]):
        for ln in tail_lines[-8:]:
            print("  " + ln[:220], flush=True)
    rss_after = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss
    peak_mb = max(rss_before, rss_after) / 1024.0
    passed = rc == 0
    status = "\033[1;32mPASS\033[0m" if passed else "\033[1;31mFAIL\033[0m"
    print(f"  {status} · {seconds:.1f}s · child peak RSS watermark {peak_mb:.0f} MB · log {log_path.relative_to(RepositoryRoot)}", flush=True)
    return GateResult(name, passed, seconds, peak_mb, command, "\n".join(tail_lines[-25:]))


def RestoreTimingOnlyPresets(keep_reauthored: bool) -> tuple[list[str], list[str]]:
    """Compare tracked .solidarc files against HEAD ignoring CompileMilliseconds; restore timing-only rewrites."""
    proc = subprocess.run(["git", "diff", "--name-only", "--", "Content/SolidArc"], cwd=RepositoryRoot,
                          capture_output=True, text=True, check=True)
    restored, substantive = [], []
    for rel in [ln.strip() for ln in proc.stdout.splitlines() if ln.strip().endswith(".solidarc")]:
        head = GitHeadBytes(rel)
        work = (RepositoryRoot / rel).read_bytes()
        if head is not None and NormalizeSolidArc(head) == NormalizeSolidArc(work):
            restored.append(rel)
            if not keep_reauthored:
                subprocess.run(["git", "checkout", "--", rel], cwd=RepositoryRoot, check=True)
        else:
            substantive.append(rel)
    return restored, substantive


def VerifyUntouchedArtifacts() -> tuple[list[str], list[str]]:
    """Every tracked PNG outside the intended Modular/MegaFactory/StudioSet outputs must match HEAD byte-for-byte."""
    proc = subprocess.run(["git", "status", "--porcelain", "--", "Exhibits/Images", "Content"],
                          cwd=RepositoryRoot, capture_output=True, text=True, check=True)
    unexpected, mutable_changed = [], []
    for line in proc.stdout.splitlines():
        rel = line[3:].strip()
        if rel.endswith(".solidarc"):
            continue
        if any(rel.startswith(prefix) for prefix in MutableImagePrefixes):
            mutable_changed.append(rel)
            continue
        if rel.endswith(".png") and Path(RepositoryRoot / rel).exists():
            head = GitHeadBytes(rel)
            work = (RepositoryRoot / rel).read_bytes()
            if head is not None and hashlib.sha256(head).digest() == hashlib.sha256(work).digest():
                continue
        unexpected.append(rel)
    return unexpected, mutable_changed


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--jobs", type=int, default=2, help="Parallel compile jobs (default 2; 4 GB RAM safe)")
    parser.add_argument("--cpu-only", action="store_true", help="Skip Vulkan GPU renders and UI exhibit captures")
    parser.add_argument("--filter", default="", help="Generator substring filter, e.g. 'Factory.' or 'Factory.JibCrane'")
    parser.add_argument("--write-presets", action="store_true", help="Overwrite tracked Content/ presets instead of Build/Validation/ModularPresets")
    parser.add_argument("--skip", action="append", default=[], help="Generator substring to skip (repeatable), e.g. 'Factory.BridgeCrane'")
    parser.add_argument("--variant", type=int, choices=[0, 1], default=-1, help="Run only default (0) or alternate (1) readings")
    parser.add_argument("--step-roundtrip", action="store_true", help="Run per-generator STEP round-trips even when filtered/skipped")
    parser.add_argument("--skip-exhibit", action="store_true", help="Skip gate 5 when the unfiltered exhibit was already verified in this session")
    parser.add_argument("--skip-studio-set", action="store_true", help="Skip gate 11 when the unfiltered Studio Set exhibit was already verified")
    parser.add_argument("--studio-variants", action="store_true", help="Also run Studio.* alternate & optical/flag variant matrix in gate 11")
    parser.add_argument("--gates", default="", help="Comma-separated gate numbers to run (3..9, 11); gates 1 & 10 always run")
    parser.add_argument("--skip-build", action="store_true", help="Do not invoke cmake --build")
    parser.add_argument("--regen-schematics", action="store_true", help="Regenerate SVG/DXF schematics instead of --check")
    parser.add_argument("--keep-reauthored", action="store_true", help="Keep timing-only .solidarc rewrites in working tree")
    args = parser.parse_args()

    env = os.environ.copy()
    tool_bin = "/tmp/frontier-tools/bin"
    if Path(tool_bin).is_dir():
        env["PATH"] = tool_bin + os.pathsep + env.get("PATH", "")

    log_dir = BuildDir / "Validation"
    results: list[GateResult] = []
    filtered = bool(args.filter) or bool(args.skip) or args.variant >= 0
    fast_factory = args.filter == "Factory." or args.filter.startswith("Factory.")
    fast_studio = args.filter == "Studio." or args.filter.startswith("Studio.")
    selected_gates: set[int] | None = None
    if args.gates:
        try:
            selected_gates = {int(tok.strip()) for tok in args.gates.split(",") if tok.strip()}
        except ValueError:
            raise SystemExit("--gates expects comma-separated integers in 3..9, 11")
        invalid = sorted(selected_gates - set(GateTargets))
        if not selected_gates or invalid:
            raise SystemExit(f"--gates must be non-empty within 3..9, 11 (invalid: {invalid})")
        if filtered:
            raise SystemExit("--gates cannot be combined with --filter/--skip/--variant")

    def Wants(number: int, default_condition: bool) -> bool:
        return (number in selected_gates) if selected_gates is not None else default_condition

    # 1. Schematics
    sch_cmd = [sys.executable, "Automation/BuildFactorySchematics.py"] + ([] if args.regen_schematics else ["--check"])
    results.append(RunGate("1 · Mega-Factory Schematics (SVG + 1:1 DXF)", sch_cmd, log_dir, env))
    if not results[-1].Passed:
        return 1
    stu_sch_cmd = [sys.executable, "Automation/BuildStudioSchematics.py"] + ([] if args.regen_schematics else ["--check"])
    results.append(RunGate("1b · Studio Set Schematics (SVG + 1:1 DXF)", stu_sch_cmd, log_dir, env))
    if not results[-1].Passed:
        return 1

    # 2. Build
    if selected_gates is not None:
        targets = sorted({GateTargets[g] for g in selected_gates})
    else:
        targets = ["SolidArcModularComponentValidation"]
        if not args.skip_exhibit:
            targets.append("SolidArcMegaFactoryExhibit")
        if not args.skip_studio_set:
            targets.append("SolidArcStudioSetExhibit")
        if not filtered:
            targets += ["SketcherWorkspaceValidation", "SolidArcProductionEquipmentValidation",
                        "SketcherDocumentValidation", "SolidArcUnifiedContainerValidation"]
    if not args.skip_build and targets:
        results.append(RunGate("2 · CMake Build", [FindCmake(), "--build", str(BuildDir), "-j", str(max(1, args.jobs))]
                               + sum((["--target", t] for t in targets), []), log_dir, env))
        if not results[-1].Passed:
            return 1

    # 3. Modular CPU
    if Wants(3, True):
        mod_args = [str(BuildDir / "SolidArcModularComponentValidation"), "--cpu-only"]
        if args.filter:
            mod_args += ["--filter", args.filter]
        if args.write_presets:
            mod_args += ["--write-presets"]
        for s in args.skip:
            mod_args += ["--skip", s]
        if args.variant >= 0:
            mod_args += ["--variant", str(args.variant)]
        results.append(RunGate(GateNames[3], mod_args, log_dir, env))
        if not results[-1].Passed:
            return 1

    # 4. Modular GPU (only full or whole-category filters; single-generator filter has no complete sheet)
    if Wants(4, not args.cpu_only and (not filtered or args.filter == "Factory.")):
        gpu_args = [str(BuildDir / "SolidArcModularComponentValidation")]
        if args.filter == "Factory.":
            gpu_args += ["--filter", "Factory."]
        results.append(RunGate(GateNames[4], gpu_args, log_dir, env))
        if not results[-1].Passed:
            return 1

    # 5. Mega-Factory assembled hall + close-up mechanical proofs
    if Wants(5, not args.skip_exhibit and (not filtered or fast_factory)):
        ex_args = [str(BuildDir / "SolidArcMegaFactoryExhibit")]
        if args.cpu_only:
            ex_args.append("--cpu-only")
        if args.step_roundtrip:
            ex_args.append("--step-roundtrip")
        if args.filter.startswith("Factory.") and args.filter != "Factory.":
            ex_args += ["--filter", args.filter]
        for s in args.skip:
            ex_args += ["--skip", s]
        results.append(RunGate(GateNames[5], ex_args, log_dir, env))
        if not results[-1].Passed:
            return 1

    # 11. Studio.* generator gates + assembled Z=0 soundstage via STEP AP214 + joint close-ups
    if Wants(11, not args.skip_studio_set and (not filtered or fast_studio)):
        st_args = [str(BuildDir / "SolidArcStudioSetExhibit")]
        if args.cpu_only:
            st_args.append("--cpu-only")
        if args.step_roundtrip:
            st_args.append("--step-roundtrip")
        if args.studio_variants:
            st_args.append("--variants")
        if args.write_presets:
            st_args.append("--write-presets")
        if fast_studio and args.filter != "Studio.":
            st_args += ["--generators-only", "--filter", args.filter]
        for s in args.skip:
            st_args += ["--skip", s]
        results.append(RunGate(GateNames[11], st_args, log_dir, env))
        if not results[-1].Passed:
            return 1

    # 6..9 Full regression suites
    for number in (6, 7, 8, 9):
        if Wants(number, not filtered):
            results.append(RunGate(GateNames[number], [str(BuildDir / GateTargets[number])], log_dir, env))

    failed = [r.Name for r in results if not r.Passed]
    executed_names = {r.Name for r in results}
    skipped_gates = [GateNames[g] for g in sorted(GateNames) if GateNames[g] not in executed_names]

    # 10. Artifact integrity & timing-only preset cleanup
    restored, substantive = RestoreTimingOnlyPresets(args.keep_reauthored)
    unexpected, mutable_changed = VerifyUntouchedArtifacts()
    if unexpected:
        failed.append("10 · Untouched Artifact Integrity: " + ", ".join(unexpected[:6]))

    report = {
        "Passed": not failed,
        "FailedGates": failed,
        "Filter": args.filter,
        "Variant": args.variant,
        "SelectedGates": sorted(selected_gates) if selected_gates is not None else None,
        "SkippedGates": skipped_gates,
        "RestoredTimingOnlyPresets": restored if not args.keep_reauthored else [],
        "SubstantivePresetChanges": substantive,
        "IntentionalImageChanges": mutable_changed,
        "UnexpectedArtifactChanges": unexpected,
        "Gates": [r.__dict__ for r in results],
    }
    log_dir.mkdir(parents=True, exist_ok=True)
    ReportPath.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    print("\n" + "=" * 78)
    if skipped_gates:
        print(f"Skipped gates ({len(skipped_gates)}): " + "; ".join(skipped_gates))
    if restored and not args.keep_reauthored:
        print(f"Restored {len(restored)} timing-only .solidarc preset rewrite(s) (CompileMilliseconds).")
    if substantive:
        print(f"Substantive .solidarc changes ({len(substantive)}): " + ", ".join(substantive[:6]))
    if unexpected:
        print(f"Unexpected artifact changes ({len(unexpected)}): " + ", ".join(unexpected[:8]))
    if failed:
        print("\033[1;31mSOLIDARC MODULAR VALIDATION FAILED\033[0m")
        for name in failed:
            print("  ✗ " + name)
        return 1
    print(f"\033[1;32mALL {len(results)} SOLIDARC GATES PASSED\033[0m · report → {ReportPath.relative_to(RepositoryRoot)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
