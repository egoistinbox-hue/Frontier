/*============================================================================================================================================
                                                        ROLLINGSTOCKVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Parity proof: builds every listed train through the engine module and digests each returned buffer for comparison with the web demo
//
// RollingStockValidation <CrashFields.bin> <Cases.txt> <Digests.txt> [DumpDirectory] [DumpLimit] [Phase]

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/RollingStock/RollingStockGenerator.h"

#include <chrono>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <sstream>

using namespace Frontier::GeometrySpace::RollingStock;
using Script::Kind;
using Script::Value;

//------------------------------------------------------------------------------------------------------------------------
//                                                    CANONICAL DIGEST
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct Digest
{
    uint32_t A = 2166136261u;
    uint32_t B = 0x9e3779b9u;
    void Byte(uint8_t X) noexcept
    {
        A = (A ^ X) * 16777619u;
        B = (((B << 5) | (B >> 27)) ^ X) * 0x27d4eb2du;
    }
    void Bytes(const void* From, size_t Count) noexcept { for (size_t I = 0u; I < Count; ++I) Byte(static_cast<const uint8_t*>(From)[I]); }
    [[nodiscard]] std::string Hex() const { char Out[17]; std::snprintf(Out, sizeof(Out), "%08x%08x", A, B); return Out; }
};

void Walk(Digest& D, const Value& V)
{
    switch (V.K)
    {
        case Kind::Undefined: D.Byte(0u); break;
        case Kind::Null: D.Byte(1u); break;
        case Kind::Boolean: D.Byte(2u); D.Byte(V.N != 0.0 ? 1u : 0u); break;
        case Kind::Number: D.Byte(3u); D.Bytes(&V.N, 8u); break;
        case Kind::String: D.Byte(4u); D.Bytes(Script::AsString(V)->S.data(), Script::AsString(V)->S.size()); D.Byte(255u); break;
        case Kind::Function: D.Byte(10u); break;
        case Kind::Typed:
        {
            const Script::TypedHeap* Held = Script::AsTyped(V);
            D.Byte(9u); D.Byte(static_cast<uint8_t>(Held->T));
            D.Bytes(Held->B->data() + Held->Off, Held->Len * Script::ElementBytes(Held->T));
            break;
        }
        case Kind::Array:
            D.Byte(5u);
            for (const Value& Item : Script::AsArray(V)->V) Walk(D, Item);
            D.Byte(6u);
            break;
        default:
            D.Byte(7u);
            for (const auto& Entry : Script::AsObject(V)->P)
            {
                const std::string& Key = Script::KeyName(Entry.first);
                D.Bytes(Key.data(), Key.size());
                D.Byte(254u);
                Walk(D, Entry.second);
            }
            D.Byte(8u);
            break;
    }
}

void Report(std::ostream& Out, size_t Case, const std::string& Path, const Value& V, int Depth)
{
    Digest D;
    Walk(D, V);
    Out << Case << ' ' << (Path.empty() ? "." : Path) << ' ' << D.Hex() << '\n';
    if (Depth >= 3) return;
    if (V.K == Kind::Array)
    {
        const auto& Items = Script::AsArray(V)->V;
        for (size_t I = 0u; I < Items.size(); ++I) Report(Out, Case, Path + "/" + std::to_string(I), Items[I], Depth + 1);
    }
    else if (V.K == Kind::Object)
    {
        for (const auto& Entry : Script::AsObject(V)->P) Report(Out, Case, Path + "/" + Script::KeyName(Entry.first), Entry.second, Depth + 1);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                       ENTRY POINT
//------------------------------------------------------------------------------------------------------------------------

int main(int ArgumentCount, char** Arguments)
{
    if (ArgumentCount < 4) { std::cerr << "RollingStockValidation <CrashFields.bin> <Cases.txt> <Digests.txt> [DumpDirectory]\n"; return 2; }
    try
    {
        std::ifstream FieldFile(Arguments[1], std::ios::binary);
        const std::vector<uint8_t> FieldBytes((std::istreambuf_iterator<char>(FieldFile)), std::istreambuf_iterator<char>());
        const RollingStockGenerator Generator(FieldBytes);

        std::ifstream CaseFile(Arguments[2]);
        std::ofstream Out(Arguments[3]);
        std::ofstream Summary(std::string(Arguments[3]) + ".summary.tsv");
        std::string Line;
        size_t Case = 0u;
        double Total = 0.0;
        const size_t DumpLimit = ArgumentCount > 5 ? static_cast<size_t>(std::atoi(Arguments[5])) : ~size_t { 0u };
        const int    Phase     = ArgumentCount > 6 ? std::atoi(Arguments[6]) : -1; // [-] - 0 or 1 runs alternate cases, so two processes share the list
        while (std::getline(CaseFile, Line))
        {
            if (Line.empty()) continue;
            if (Phase >= 0 && static_cast<int>(Case % 2u) != Phase) { ++Case; continue; }
            std::istringstream Fields(Line);
            TrainRequest Request;
            Fields >> Request.Seed >> Request.Consist >> Request.CarCount >> Request.Damage >> Request.Severity;
            const auto Started = std::chrono::steady_clock::now();
            const Value Train = Generator.ConstructUntyped(Request);
            const double Elapsed = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - Started).count();
            Total += Elapsed;
            Report(Out, Case, "", Train, 0);
            Summary << Case << '\t' << Generator.Fingerprint(Train) << '\t' << static_cast<long>(Elapsed) << '\n';
            if (ArgumentCount > 4 && Case < DumpLimit)
            {
                const GeneratedTrain Typed = Generator.Describe(Train);
                WritePreviewDump(Typed, std::string(Arguments[4]) + "/Case" + std::to_string(Case) + ".bin");
            }
            std::cerr << "case " << Case << " (" << Line << ") " << static_cast<long>(Elapsed) << " ms\n";
            ++Case;
        }
        std::cerr << Case << " cases, " << static_cast<long>(Total) << " ms\n";
    }
    catch (const std::exception& Failure)
    {
        std::cerr << "FAILED: " << Failure.what() << '\n';
        return 1;
    }
    return 0;
}
