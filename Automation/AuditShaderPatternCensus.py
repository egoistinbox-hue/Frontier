#!/usr/bin/env python3
#===------------------------------------------------------------------------------------------------------===#
#                                             AUDITSHADERPATTERNSCRIPT.PY
#===------------------------------------------------------------------------------------------------------===#
# 🧩 One-shot GPU anti-pattern census across every `.slang` unit (regex heuristics; comments stripped).
import os, re, sys, json
from collections import Counter, defaultdict

ROOT = sys.argv[1] if len(sys.argv) > 1 else "Engine/Shaders"
LINE_COMMENT = re.compile(r"//.*$")
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.DOTALL)

def strip(src):
    src = BLOCK_COMMENT.sub(lambda m: "\n" * m.group(0).count("\n"), src)
    return LINE_COMMENT.sub("", src)

PATTERNS = {
    # name: (regex, description)
    "HardcodedPi":      (r"(?<![\w.])(3\.14159|6\.28318|1\.57079|0\.78539|0\.31830|0\.15915)(?![\w.])", "inline π/τ instead of FrontierPi/FrontierTau"),
    "PowCall":          (r"\bpow\s*\(", "pow() — slow on AMD (2×MUL+exp/log chain); check constant exponents"),
    "ExpCall":          (r"\bexp\s*\(", "exp() — transcendental"),
    "LogCall":          (r"\blog\s*\(", "log() — transcendental"),
    "Log2Call":         (r"\blog2\s*\(", "log2() — transcendental"),
    "Exp2Call":         (r"\bexp2\s*\(", "exp2() — cheaper than exp; fine"),
    "SqrtCall":         (r"\bsqrt\s*\(", "sqrt() — fine on modern HW; avoid chains"),
    "RsqrtCall":        (r"\brsqrt\s*\(|\binversesqrt\s*\(", "rsqrt() — cheap"),
    "TrigCall":         (r"\b(sin|cos|tan|atan2?|asin|acos|sincos)\s*\(", "trig — transcendental"),
    "NormalizeCall":    (r"\bnormalize\s*\(", "normalize() = rsqrt + 3 MUL; hoist if reused"),
    "LengthCall":       (r"\blength\s*\(", "length()"),
    "DivNonPow2":       (r"\b(?:/\s*(?:3|5|6|7|9|10|11|12|13|14|15|17|18|19|20|24|25|30|36|45|60|90|180|255|256|360|1000)\.0+[fF]?\b|/\s*(?:3|5|6|7|9|11|13|15|17|19|21|23|25|27|29|31)\b(?![\w.]))", "division by non-power-of-2 constant (→ precompute reciprocal)"),
    "FloatDivision":    (r"\b(?:[A-Za-z_]\w*|\))\s*/\s*[A-Za-z_(]", "runtime float division (inspect for reciprocal hoisting)"),
    "MatrixInverse":    (r"\binverse\s*\(|\btranspose\s*\(|\bdeterminant\s*\(", "matrix inverse/transpose/det per-invocation"),
    "Discard":          (r"\bdiscard\b", "discard in fragment (disables early-Z)"),
    "TextureSample":    (r"\.(Sample|SampleLevel|SampleGrad|Gather|GatherRed|GatherGreen|GatherBlue|GatherAlpha|Load)\s*\(", "texture fetch"),
    "NonUniformBranch": (r"\bif\s*\(\s*(?:Uniforms|Params|Push)\w*\.\w+\s*[=!<>]", "branch on uniform (OK — but check it is really uniform)"),
    "LoopFor":          (r"\bfor\s*\(", "for loop"),
    "LoopWhile":        (r"\bwhile\s*\(", "while loop (unbounded → hurts occupancy)"),
    "Unroll":           (r"\[unroll", "explicit unroll"),
    "Branch":           (r"\[branch", "explicit branch"),
    "WaveOp":           (r"\b(WaveReadLaneAt|WaveActiveAllTrue|WaveActiveAnyTrue|WaveActiveBallot|WaveActiveSum|WaveActiveProduct|WavePrefixSum|WavePrefixProduct|WaveGetLaneIndex|WaveGetLaneCount|WaveIsFirstLane|WaveReadLaneFirst|QuadReadAcross|QuadSwap)\b|GroupBroadcast|ActiveBallot|ActiveBroadcast", "wave/subgroup intrinsic"),
    "Atomic":           (r"\bAtomic(Add|Or|And|Xor|Min|Max|Exchange|CompareExchange|CompareStore)\b|\bInterlockedAdd\b|\bInterlockedOr\b", "atomic op"),
    "GroupShared":      (r"\bgroupshared\b|\bshared\b", "group-shared memory"),
    "Barrier":          (r"\b(GroupMemoryBarrierWithGroupSync|AllMemoryBarrierWithGroupSync|DeviceMemoryBarrier|GroupMemoryBarrier)\b|\bbarrier\s*\(", "barrier"),
    "Double":           (r"\bdouble\b", "double precision (FP64 — 1/16..1/64 rate on consumer GPUs)"),
    "Int64":            (r"\b(uint64_t|int64_t)\b", "64-bit integer"),
    "NumThreads":       (r"\[numthreads\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)", "numthreads"),
    "StaticConst":      (r"^\s*static\s+const\b", "named constant"),
    "StructBuffer":     (r"StructuredBuffer<|RWStructuredBuffer<|ByteAddressBuffer<|RWByteAddressBuffer<", "buffer binding"),
    "Binding":          (r"\[\[vk::binding\s*\(\s*(\d+)\s*,\s*(\d+)\s*\)\]\]", "descriptor binding"),
    "SamplerState":     (r"SamplerState", "sampler"),
    "PushConstant":     (r"\[\[vk::push_constant\]\]", "push constant block"),
    "DynamicBranch":    (r"\bif\s*\(\s*[A-Za-z_]\w*(\.\w+)*\s*(==|!=|<|>|<=|>=)\s*[A-Za-z0-9_.\-]+\s*\)\s*\{?\s*$", "branch on varying (divergence) — heuristic"),
    "VarDeclInLoop":    (r"\bfor\s*\([^\n]*\)\s*\{?\s*$", "for-loop header (inspect for loop-invariant work in body)"),
}

def main():
    files = []
    for d, _, fs in os.walk(ROOT):
        for f in sorted(fs):
            if f.endswith(".slang"):
                files.append(os.path.join(d, f))
    files.sort()
    totals = Counter()
    per_file = defaultdict(Counter)
    numthreads = Counter()
    bindings = Counter()
    total_lines = 0
    for p in files:
        raw = open(p, encoding="utf-8", errors="replace").read()
        total_lines += raw.count("\n")
        src = strip(raw)
        for name, (rx, _) in PATTERNS.items():
            ms = re.findall(rx, src, re.MULTILINE)
            n = len(ms)
            if name == "NumThreads":
                for m in re.finditer(rx, src):
                    numthreads["%sx%sx%s" % (m.group(1), m.group(2), m.group(3))] += 1
            if name == "Binding":
                for m in re.finditer(rx, src):
                    bindings["set%d" % int(m.group(2))] += 1
            totals[name] += n
            per_file[p][name] = n
    print(f"Scanned {len(files)} .slang files, {total_lines:,} lines\n")
    print("| Pattern | Count | Per 1k lines |")
    print("| :--- | ---: | ---: |")
    for name, (_, desc) in PATTERNS.items():
        n = totals[name]
        print(f"| `{name}` — {desc} | {n} | {1000.0*n/max(total_lines,1):.2f} |")
    print("\nnumthreads distribution:", dict(numthreads))
    print("descriptor set usage:", dict(bindings))
    print("\nTop files by PowCall:")
    for p, c in sorted(per_file.items(), key=lambda kv: -kv[1]["PowCall"])[:12]:
        if c["PowCall"]:
            print(f"  {c['PowCall']:4d} pow  {c['ExpCall']:4d} exp  {c['NormalizeCall']:4d} norm  {c['TrigCall']:4d} trig  {c['DivNonPow2']:4d} divNP2  {p}")
    print("\nTop files by ExpCall:")
    for p, c in sorted(per_file.items(), key=lambda kv: -kv[1]["ExpCall"])[:12]:
        if c["ExpCall"]:
            print(f"  {c['ExpCall']:4d} exp  {c['PowCall']:4d} pow  {p}")
    print("\nTop files by DivNonPow2:")
    for p, c in sorted(per_file.items(), key=lambda kv: -kv[1]["DivNonPow2"])[:12]:
        if c["DivNonPow2"]:
            print(f"  {c['DivNonPow2']:4d}  {p}")

if __name__ == "__main__":
    main()
