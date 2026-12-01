#===------------------------------------------------------------------------------------------------------===#
#                                               AUDITSHADERNUMERICLITERALS.PY
#===------------------------------------------------------------------------------------------------------===#
# 🧩 Shader literal audit: locates inline numeric literals (magic numbers) in every `.slang` unit
#    under `Engine/Shaders/`, classifies each by syntactic role, ranks files by density, and emits
#    a Markdown ledger so annotation sessions can be scheduled by impact rather than by guesswork.
#
# 💡 Usage:
#     python3 Automation/AuditShaderNumericLiterals.py                 # Markdown ledger to stdout
#     python3 Automation/AuditShaderNumericLiterals.py --root Engine   # restrict scan root
#     python3 Automation/AuditShaderNumericLiterals.py --top 40        # show 40 files (default 25)
#     python3 Automation/AuditShaderNumericLiterals.py --verbose       # also list every literal site
#
# 📝 Classification rules (a literal is "unannotated" when the line carries no `//` comment):
#     • `Trivial`     : 0, 1, 2, -1 and their float forms — universally readable, annotation optional.
#     • `Index`       : literal inside `[...]` subscripts — slot semantics, annotate when non-obvious.
#     • `Named`       : literal on a `static const` / `const` / `let` declaration line — already named.
#     • `Magic`       : everything else inline — THESE are the annotation targets (what / role / why).

import argparse
import os
import re
import sys
from collections import OrderedDict

TRIVIAL_SET = {"0", "1", "2", "-1", "0.0", "1.0", "2.0", "-1.0", "0f", "1f", "2f", "-1f", "0.0f", "1.0f", "2.0f", "-1.0f"}

LINE_COMMENT = re.compile(r"//.*$")
BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.DOTALL)
STRING_LITERAL = re.compile(r"\"(?:\\.|[^\"\\])*\"")
NUMERIC_TOKEN = re.compile(r"(?<![\w.])(0[xX][0-9a-fA-F]+[uU]?|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?[fFuU]?)(?![\w.])")
NAMED_DECLARATION = re.compile(r"^\s*(static\s+)?(const|let)\b")
SWIZZLE_COMPONENTS = re.compile(r"\.[xyzwrgba]{1,4}\b")


def StripComments(Source):
    """Remove `//` and `/* */` comments while preserving line count and column offsets."""
    Deficient = BLOCK_COMMENT.sub(lambda Match: "\n" * Match.group(0).count("\n"), Source)
    return LINE_COMMENT.sub("", Deficient)


def HasInlineComment(RawLine):
    """True when the original source line carries a trailing `//` annotation."""
    return "//" in RawLine


def Normalize(Token):
    """Collapse float suffix variants so `1.0f` and `1.0` compare equal against the trivial set."""
    Stripped = Token.rstrip("fFuU")
    if Stripped.endswith("."):
        Stripped = Stripped[:-1]
    try:
        Numeric = float(Stripped)
    except ValueError:
        return Token
    if Numeric == int(Numeric):
        return str(int(Numeric))
    return repr(Numeric)


def ClassifyToken(CleanLine, RawLine, Column, Token):
    """Assign one of: Named / Index / Trivial / Magic / Annotated."""
    if NAMED_DECLARATION.match(CleanLine):
        return "Named"
    Before = CleanLine[:Column]
    OpenBracket = Before.rfind("[")
    CloseBracket = Before.rfind("]")
    if OpenBracket > CloseBracket:
        return "Index"
    if Normalize(Token) in TRIVIAL_SET:
        return "Trivial"
    if HasInlineComment(RawLine):
        return "Annotated"
    return "Magic"


def AuditFile(Path):
    """Return per-category literal counts plus the list of unannotated magic sites for one file."""
    with open(Path, "r", encoding="utf-8", errors="replace") as Handle:
        RawLines = Handle.read().split("\n")
    Counts = {"Named": 0, "Index": 0, "Trivial": 0, "Annotated": 0, "Magic": 0}
    Sites = []
    for LineNumber, RawLine in enumerate(RawLines, start=1):
        if RawLine.lstrip().startswith("#"):
            continue
        CleanLine = StripComments(STRING_LITERAL.sub('""', RawLine))
        for Match in NUMERIC_TOKEN.finditer(CleanLine):
            Category = ClassifyToken(CleanLine, RawLine, Match.start(), Match.group(1))
            Counts[Category] += 1
            if Category == "Magic":
                Sites.append((LineNumber, Match.group(1), RawLine.rstrip()))
    return Counts, Sites, len(RawLines)


def FormatTable(Rows, Header):
    """Render an aligned Markdown table."""
    Output = ["| " + " | ".join(Header) + " |", "| " + " | ".join("---:" if Index > 0 else ":---" for Index in range(len(Header))) + " |"]
    for Row in Rows:
        Output.append("| " + " | ".join(str(Cell) for Cell in Row) + " |")
    return "\n".join(Output)


def main():
    Parser = argparse.ArgumentParser(description="Audit inline numeric literals in `.slang` shaders.")
    Parser.add_argument("--root", default="Engine/Shaders", help="Directory scanned recursively for `.slang` files")
    Parser.add_argument("--top", type=int, default=25, help="Number of files listed in the density ranking")
    Parser.add_argument("--verbose", action="store_true", help="Also list every unannotated magic literal site")
    Arguments = Parser.parse_args()

    ScriptDirectory = os.path.dirname(os.path.abspath(__file__))
    RepositoryRoot = os.path.dirname(ScriptDirectory)
    ScanRoot = os.path.join(RepositoryRoot, Arguments.root)
    if not os.path.isdir(ScanRoot):
        print(f"[AuditShaderNumericLiterals] scan root missing: {ScanRoot}", file=sys.stderr)
        return 1

    ShaderPaths = []
    for Directory, _, Files in os.walk(ScanRoot):
        for FileName in sorted(Files):
            if FileName.endswith(".slang"):
                ShaderPaths.append(os.path.join(Directory, FileName))
    ShaderPaths.sort()

    PerFile = OrderedDict()
    Totals = {"Named": 0, "Index": 0, "Trivial": 0, "Annotated": 0, "Magic": 0}
    TotalLines = 0
    for Path in ShaderPaths:
        Counts, Sites, LineCount = AuditFile(Path)
        Relative = os.path.relpath(Path, RepositoryRoot)
        PerFile[Relative] = (Counts, Sites, LineCount)
        for Key in Totals:
            Totals[Key] += Counts[Key]
        TotalLines += LineCount

    print("## Shader Literal Audit Ledger\n")
    print(f"> Root `{Arguments.root}` · {len(ShaderPaths)} `.slang` units · {TotalLines:,} lines · "
          f"**{Totals['Magic']:,} unannotated magic literals** · {Totals['Annotated']:,} annotated inline · "
          f"{Totals['Named']:,} named constants · {Totals['Index']:,} subscript indices · {Totals['Trivial']:,} trivial\n")

    Ranked = sorted(PerFile.items(), key=lambda Item: Item[1][0]["Magic"], reverse=True)
    Rows = []
    Cumulative = 0
    for Rank, (Relative, (Counts, _, LineCount)) in enumerate(Ranked[: Arguments.top], start=1):
        Cumulative += Counts["Magic"]
        Share = 100.0 * Counts["Magic"] / max(Totals["Magic"], 1)
        Rows.append([Rank, f"`{Relative}`", LineCount, Counts["Magic"], Counts["Annotated"], f"{Share:.1f}%",
                     f"{100.0 * Cumulative / max(Totals['Magic'], 1):.1f}%"])
    print(FormatTable(Rows, ["#", "Shader unit", "Lines", "Magic", "Annotated", "Share", "Cum."]))
    print()

    if Arguments.verbose:
        for Relative, (Counts, Sites, _) in Ranked:
            if not Sites:
                continue
            print(f"### `{Relative}` — {Counts['Magic']} magic literals\n")
            for LineNumber, Token, Text in Sites:
                print(f"- L{LineNumber}: `{Token}` — `{Text.strip()[:140]}`")
            print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
