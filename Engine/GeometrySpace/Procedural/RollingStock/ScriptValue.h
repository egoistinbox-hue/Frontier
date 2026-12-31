/*============================================================================================================================================
                                                               SCRIPTVALUE.H
============================================================================================================================================*/
// 🧩 Value runtime under the machine-translated rolling stock core: reproduces the arithmetic, containers and call order of the web generator

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include <algorithm>
#include <charconv>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <initializer_list>
#include <limits>
#include <memory>
#include <stdexcept>
#include <string>
#include <string_view>
#include <type_traits>
#include <unordered_map>
#include <utility>
#include <vector>

namespace Frontier::GeometrySpace::RollingStock::Script
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class Kind : uint8_t { Undefined, Null, Boolean, Number, String, Object, Array, Function, Typed, Map, Set };
enum class TypedKind : uint8_t { Float32, Float64, Uint8, Uint16, Uint32, Int8, Int16, Int32 };

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct Heap
{
    uint32_t Refs = 0u; // [-] - Intrusive count; generation is single-threaded per train
    virtual ~Heap() = default;
};

class Value
{
public:
    Kind   K = Kind::Undefined;
    double N = 0.0;
    Heap*  H = nullptr;

    Value() noexcept = default;
    template <typename T>
        requires(std::is_arithmetic_v<T> && !std::is_same_v<T, bool>)
    Value(T Number) noexcept : K(Kind::Number), N(static_cast<double>(Number)) {}
    Value(bool Flag) noexcept : K(Kind::Boolean), N(Flag ? 1.0 : 0.0) {}
    Value(const char*) = delete;
    Value(Kind Which, Heap* Held) noexcept : K(Which), H(Held) { if (H) ++H->Refs; }
    Value(const Value& Other) noexcept : K(Other.K), N(Other.N), H(Other.H) { if (H) ++H->Refs; }
    Value(Value&& Other) noexcept : K(Other.K), N(Other.N), H(Other.H) { Other.H = nullptr; Other.K = Kind::Undefined; }
    Value& operator=(const Value& Other) noexcept
    {
        if (Other.H) ++Other.H->Refs;
        Release();
        K = Other.K; N = Other.N; H = Other.H;
        return *this;
    }
    Value& operator=(Value&& Other) noexcept
    {
        if (this != &Other) { Release(); K = Other.K; N = Other.N; H = Other.H; Other.H = nullptr; Other.K = Kind::Undefined; }
        return *this;
    }
    ~Value() { Release(); }

private:
    void Release() noexcept { if (H && --H->Refs == 0u) delete H; H = nullptr; }
};

struct Args
{
    const Value* P = nullptr;
    size_t       C = 0u;
    Args() = default;
    Args(std::initializer_list<Value> List) : P(List.begin()), C(List.size()) {}
    Args(const std::vector<Value>& List) : P(List.data()), C(List.size()) {}
    const Value& operator[](size_t Index) const { static const Value Absent; return Index < C ? P[Index] : Absent; }
};

using Native = std::function<Value(const Value&, Args)>;
using Box    = std::shared_ptr<Value>;

struct StringHeap final : Heap { std::string S; };
struct ObjectHeap final : Heap { std::vector<std::pair<uint32_t, Value>> P; Value Proto; };
struct ArrayHeap final : Heap { std::vector<Value> V; };
struct FunctionHeap final : Heap { Native F; Value Proto; int TypedConstructor = -1; };
struct TypedHeap final : Heap { TypedKind T = TypedKind::Float32; std::shared_ptr<std::vector<uint8_t>> B; size_t Off = 0u; size_t Len = 0u; bool WholeBuffer = false; };
struct MapHeap final : Heap
{
    struct Entry { Value K; Value V; bool Live = true; };
    std::vector<Entry> E;
    std::unordered_map<std::string, size_t> Index;
    size_t LiveCount = 0u;
};

struct P2 { Value A; Value B; };            // [-] - Braced construction pins left-to-right evaluation, as the source language does
struct P3 { Value A; Value B; Value C; };
struct MethodCall { Value O; uint32_t K; Args A; };
struct PlainCall { Value F; Value T; Args A; };
struct SpreadItem { Value V; bool Expand; };

struct ScriptError : std::runtime_error { using std::runtime_error::runtime_error; };

//------------------------------------------------------------------------------------------------------------------------
//                                                    PROPERTY INTERNING
//------------------------------------------------------------------------------------------------------------------------

struct InternTable { std::unordered_map<std::string, uint32_t> Ids; std::vector<std::string> Names; };
inline InternTable& Interns() { static InternTable Table; return Table; }
inline uint32_t Intern(std::string_view Name)
{
    InternTable& Table = Interns();
    const auto Found = Table.Ids.find(std::string(Name));
    if (Found != Table.Ids.end()) return Found->second;
    const uint32_t Id = static_cast<uint32_t>(Table.Names.size());
    Table.Names.emplace_back(Name);
    Table.Ids.emplace(std::string(Name), Id);
    return Id;
}
inline const std::string& KeyName(uint32_t Id) { return Interns().Names[Id]; }

#define FRONTIER_SCRIPT_KEY(Name) inline const uint32_t RK_##Name = Intern(#Name);
FRONTIER_SCRIPT_KEY(length) FRONTIER_SCRIPT_KEY(constructor) FRONTIER_SCRIPT_KEY(size) FRONTIER_SCRIPT_KEY(push) FRONTIER_SCRIPT_KEY(pop)
FRONTIER_SCRIPT_KEY(map) FRONTIER_SCRIPT_KEY(filter) FRONTIER_SCRIPT_KEY(forEach) FRONTIER_SCRIPT_KEY(some) FRONTIER_SCRIPT_KEY(every)
FRONTIER_SCRIPT_KEY(find) FRONTIER_SCRIPT_KEY(findIndex) FRONTIER_SCRIPT_KEY(slice) FRONTIER_SCRIPT_KEY(concat) FRONTIER_SCRIPT_KEY(reverse)
FRONTIER_SCRIPT_KEY(flatMap) FRONTIER_SCRIPT_KEY(flat) FRONTIER_SCRIPT_KEY(splice) FRONTIER_SCRIPT_KEY(reduce) FRONTIER_SCRIPT_KEY(sort)
FRONTIER_SCRIPT_KEY(join) FRONTIER_SCRIPT_KEY(fill) FRONTIER_SCRIPT_KEY(includes) FRONTIER_SCRIPT_KEY(indexOf) FRONTIER_SCRIPT_KEY(set)
FRONTIER_SCRIPT_KEY(get) FRONTIER_SCRIPT_KEY(has) FRONTIER_SCRIPT_KEY(add) FRONTIER_SCRIPT_KEY(keys) FRONTIER_SCRIPT_KEY(values)
FRONTIER_SCRIPT_KEY(entries) FRONTIER_SCRIPT_KEY(subarray) FRONTIER_SCRIPT_KEY(padStart) FRONTIER_SCRIPT_KEY(charCodeAt) FRONTIER_SCRIPT_KEY(split)
FRONTIER_SCRIPT_KEY(toString) FRONTIER_SCRIPT_KEY(toFixed) FRONTIER_SCRIPT_KEY(shift) FRONTIER_SCRIPT_KEY(unshift) FRONTIER_SCRIPT_KEY(toUpperCase)
FRONTIER_SCRIPT_KEY(startsWith) FRONTIER_SCRIPT_KEY(clear)
inline const uint32_t RK_delete = Intern("delete");
inline const uint32_t RK_buffer = Intern("buffer");
inline const uint32_t RK_byteOffset = Intern("byteOffset");
inline const uint32_t RK_byteLength = Intern("byteLength");
#undef FRONTIER_SCRIPT_KEY

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTRUCTION
//------------------------------------------------------------------------------------------------------------------------

inline Value Null() { Value Out; Out.K = Kind::Null; return Out; }
inline Value Str(std::string Text) { auto* Held = new StringHeap; Held->S = std::move(Text); return Value(Kind::String, Held); }
inline Value NewObject() { return Value(Kind::Object, new ObjectHeap); }
inline Value MakeArray(Args Items) { auto* Held = new ArrayHeap; Held->V.assign(Items.P, Items.P + Items.C); return Value(Kind::Array, Held); }
inline Value MakeFn(Native Body) { auto* Held = new FunctionHeap; Held->F = std::move(Body); return Value(Kind::Function, Held); }
inline Box   NewBox(Value Initial = Value()) { return std::make_shared<Value>(std::move(Initial)); }
inline bool  IsUndef(const Value& V) noexcept { return V.K == Kind::Undefined; }
inline bool  IsNullish(const Value& V) noexcept { return V.K == Kind::Undefined || V.K == Kind::Null; }

inline ObjectHeap*   AsObject(const Value& V) { return static_cast<ObjectHeap*>(V.H); }
inline ArrayHeap*    AsArray(const Value& V) { return static_cast<ArrayHeap*>(V.H); }
inline StringHeap*   AsString(const Value& V) { return static_cast<StringHeap*>(V.H); }
inline FunctionHeap* AsFunction(const Value& V) { return static_cast<FunctionHeap*>(V.H); }
inline TypedHeap*    AsTyped(const Value& V) { return static_cast<TypedHeap*>(V.H); }
inline MapHeap*      AsMap(const Value& V) { return static_cast<MapHeap*>(V.H); }

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONVERSION
//------------------------------------------------------------------------------------------------------------------------

inline std::string NumToStr(double D)
{
    if (std::isnan(D)) return "NaN";
    if (std::isinf(D)) return D < 0 ? "-Infinity" : "Infinity";
    if (D == 0.0) return "0";
    char Buffer[400];
    const double Magnitude = std::fabs(D);
    if (Magnitude >= 1e-6 && Magnitude < 1e21)
    {
        const auto Result = std::to_chars(Buffer, Buffer + sizeof(Buffer), D, std::chars_format::fixed);
        return std::string(Buffer, Result.ptr);
    }
    const auto Result = std::to_chars(Buffer, Buffer + sizeof(Buffer), D, std::chars_format::scientific);
    std::string Text(Buffer, Result.ptr);
    const size_t Mark = Text.find('e');
    if (Mark != std::string::npos) while (Mark + 2 < Text.size() - 1 && Text[Mark + 2] == '0') Text.erase(Mark + 2, 1);
    return Text;
}

inline double ToNum(const Value& V)
{
    switch (V.K)
    {
        case Kind::Number: case Kind::Boolean: return V.N;
        case Kind::Null: return 0.0;
        case Kind::String:
        {
            const std::string& Text = AsString(V)->S;
            size_t First = 0u; size_t Last = Text.size();
            while (First < Last && std::isspace(static_cast<unsigned char>(Text[First]))) ++First;
            while (Last > First && std::isspace(static_cast<unsigned char>(Text[Last - 1]))) --Last;
            if (First == Last) return 0.0;
            const std::string Trimmed = Text.substr(First, Last - First);
            char* End = nullptr;
            const double Parsed = std::strtod(Trimmed.c_str(), &End);
            return End == Trimmed.c_str() + Trimmed.size() ? Parsed : std::numeric_limits<double>::quiet_NaN();
        }
        default: return std::numeric_limits<double>::quiet_NaN();
    }
}

inline int32_t ToInt32(double D)
{
    if (!std::isfinite(D)) return 0;
    double Wrapped = std::fmod(std::trunc(D), 4294967296.0);
    if (Wrapped < 0) Wrapped += 4294967296.0;
    return static_cast<int32_t>(static_cast<uint32_t>(Wrapped));
}
inline int32_t  ToInt32(const Value& V) { return ToInt32(ToNum(V)); }
inline uint32_t ToUint32(const Value& V) { return static_cast<uint32_t>(ToInt32(ToNum(V))); }

inline bool Truthy(const Value& V)
{
    switch (V.K)
    {
        case Kind::Undefined: case Kind::Null: return false;
        case Kind::Boolean: return V.N != 0.0;
        case Kind::Number: return V.N != 0.0 && !std::isnan(V.N);
        case Kind::String: return !AsString(V)->S.empty();
        default: return true;
    }
}

inline std::string ToStr(const Value& V);
inline std::string JoinArray(const Value& V, const std::string& Separator)
{
    std::string Out;
    const auto& Items = AsArray(V)->V;
    for (size_t I = 0u; I < Items.size(); ++I)
    {
        if (I) Out += Separator;
        if (!IsNullish(Items[I])) Out += ToStr(Items[I]);
    }
    return Out;
}
inline std::string ToStr(const Value& V)
{
    switch (V.K)
    {
        case Kind::Undefined: return "undefined";
        case Kind::Null: return "null";
        case Kind::Boolean: return V.N != 0.0 ? "true" : "false";
        case Kind::Number: return NumToStr(V.N);
        case Kind::String: return AsString(V)->S;
        case Kind::Array: return JoinArray(V, ",");
        default: return "[object Object]";
    }
}

inline bool SEq(const Value& A, const Value& B)
{
    if (A.K != B.K) return false;
    switch (A.K)
    {
        case Kind::Undefined: case Kind::Null: return true;
        case Kind::Boolean: case Kind::Number: return A.N == B.N;
        case Kind::String: return AsString(A)->S == AsString(B)->S;
        default: return A.H == B.H;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   REFERENCE MATHEMATICS
//------------------------------------------------------------------------------------------------------------------------
// The browser engine evaluates sin, cos, exp, asin, atan2 and pow with the fdlibm algorithms rather than the platform library, and the two
// differ in the last bit for a few percent of arguments. These are the same algorithms, so a seed gives the same train on every toolchain.
// Set bits in FRONTIER_SCRIPT_PLATFORM_MATH (1 sin/cos, 2 exp, 4 asin, 8 pow) to fall back to the platform library for a family.

#ifndef FRONTIER_SCRIPT_PLATFORM_MATH
#define FRONTIER_SCRIPT_PLATFORM_MATH 0
#endif

inline int32_t  HighWord(double X) { uint64_t B; std::memcpy(&B, &X, 8); return static_cast<int32_t>(B >> 32); }
inline uint32_t LowWord(double X) { uint64_t B; std::memcpy(&B, &X, 8); return static_cast<uint32_t>(B); }
inline double   FromWords(int32_t High, uint32_t Low) { const uint64_t B = (static_cast<uint64_t>(static_cast<uint32_t>(High)) << 32) | Low; double X; std::memcpy(&X, &B, 8); return X; }
inline double   WithHighWord(double X, int32_t High) { return FromWords(High, LowWord(X)); }
inline double   WithLowWordZero(double X) { return FromWords(HighWord(X), 0u); }

inline double KernelSin(double X, double Y, bool Tail)
{
    static const double S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04, S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
    if ((HighWord(X) & 0x7fffffff) < 0x3e400000 && static_cast<int>(X) == 0) return X;
    const double Z = X * X;
    const double V = Z * X;
    const double R = S2 + Z * (S3 + Z * (S4 + Z * (S5 + Z * S6)));
    if (!Tail) return X + V * (S1 + Z * R);
    return X - ((Z * (0.5 * Y - V * R) - Y) - V * S1);
}
inline double KernelCos(double X, double Y)
{
    static const double C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05, C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
    const int32_t Ix = HighWord(X) & 0x7fffffff;
    if (Ix < 0x3e400000 && static_cast<int>(X) == 0) return 1.0;
    const double Z = X * X;
    const double R = Z * (C1 + Z * (C2 + Z * (C3 + Z * (C4 + Z * (C5 + Z * C6)))));
    if (Ix < 0x3FD33333) return 1.0 - (0.5 * Z - (Z * R - X * Y));
    const double Qx = Ix > 0x3fe90000 ? 0.28125 : FromWords(Ix - 0x00200000, 0u);
    const double Hz = 0.5 * Z - Qx;
    const double A = 1.0 - Qx;
    return A - (Hz - (Z * R - X * Y));
}
// Returns the quadrant and the reduced argument in Y[0] + Y[1]; Valid is false beyond the medium range, where the caller falls back
inline int ReducePiOverTwo(double X, double* Y, bool& Valid)
{
    static const double InvPio2 = 6.36619772367581382433e-01, Pio2_1 = 1.57079632673412561417e+00, Pio2_1t = 6.07710050650619224932e-11, Pio2_2 = 6.07710050630396597660e-11,
                        Pio2_2t = 2.02226624879595063154e-21, Pio2_3 = 2.02226624871116645580e-21, Pio2_3t = 8.47842766036889956997e-32;
    const int32_t Hx = HighWord(X);
    const int32_t Ix = Hx & 0x7fffffff;
    Valid = true;
    if (Ix < 0x4002d97c)
    {
        if (Hx > 0)
        {
            double Z = X - Pio2_1;
            if (Ix != 0x3ff921fb) { Y[0] = Z - Pio2_1t; Y[1] = (Z - Y[0]) - Pio2_1t; }
            else { Z -= Pio2_2; Y[0] = Z - Pio2_2t; Y[1] = (Z - Y[0]) - Pio2_2t; }
            return 1;
        }
        double Z = X + Pio2_1;
        if (Ix != 0x3ff921fb) { Y[0] = Z + Pio2_1t; Y[1] = (Z - Y[0]) + Pio2_1t; }
        else { Z += Pio2_2; Y[0] = Z + Pio2_2t; Y[1] = (Z - Y[0]) + Pio2_2t; }
        return -1;
    }
    if (Ix > 0x413921fb) { Valid = false; return 0; }
    double T = std::fabs(X);
    const int N = static_cast<int>(T * InvPio2 + 0.5);
    const double Fn = static_cast<double>(N);
    double R = T - Fn * Pio2_1;
    double W = Fn * Pio2_1t;
    const int32_t J = Ix >> 20;
    Y[0] = R - W;
    int32_t I = J - ((HighWord(Y[0]) >> 20) & 0x7ff);
    if (I > 16)
    {
        T = R; W = Fn * Pio2_2; R = T - W; W = Fn * Pio2_2t - ((T - R) - W); Y[0] = R - W;
        I = J - ((HighWord(Y[0]) >> 20) & 0x7ff);
        if (I > 49) { T = R; W = Fn * Pio2_3; R = T - W; W = Fn * Pio2_3t - ((T - R) - W); Y[0] = R - W; }
    }
    Y[1] = (R - Y[0]) - W;
    if (Hx < 0) { Y[0] = -Y[0]; Y[1] = -Y[1]; return -N; }
    return N;
}
inline double ReferenceSin(double X)
{
    if ((FRONTIER_SCRIPT_PLATFORM_MATH & 1) || !std::isfinite(X)) return std::sin(X);
    if ((HighWord(X) & 0x7fffffff) <= 0x3fe921fb) return KernelSin(X, 0.0, false);
    double Y[2]; bool Valid = false;
    const int N = ReducePiOverTwo(X, Y, Valid);
    if (!Valid) return std::sin(X);
    switch (N & 3) { case 0: return KernelSin(Y[0], Y[1], true); case 1: return KernelCos(Y[0], Y[1]); case 2: return -KernelSin(Y[0], Y[1], true); default: return -KernelCos(Y[0], Y[1]); }
}
inline double ReferenceCos(double X)
{
    if ((FRONTIER_SCRIPT_PLATFORM_MATH & 1) || !std::isfinite(X)) return std::cos(X);
    if ((HighWord(X) & 0x7fffffff) <= 0x3fe921fb) return KernelCos(X, 0.0);
    double Y[2]; bool Valid = false;
    const int N = ReducePiOverTwo(X, Y, Valid);
    if (!Valid) return std::cos(X);
    switch (N & 3) { case 0: return KernelCos(Y[0], Y[1]); case 1: return -KernelSin(Y[0], Y[1], true); case 2: return -KernelCos(Y[0], Y[1]); default: return KernelSin(Y[0], Y[1], true); }
}
inline double ReferenceExp(double X)
{
    static const double HalF[2] = { 0.5, -0.5 }, Ln2Hi[2] = { 6.93147180369123816490e-01, -6.93147180369123816490e-01 }, Ln2Lo[2] = { 1.90821492927058770002e-10, -1.90821492927058770002e-10 };
    static const double InvLn2 = 1.44269504088896338700e+00, P1 = 1.66666666666666019037e-01, P2 = -2.77777777770155933842e-03, P3 = 6.61375632143793436117e-05, P4 = -1.65339022054652515390e-06, P5 = 4.13813679705723846039e-08;
    uint32_t Hx = static_cast<uint32_t>(HighWord(X));
    const int Sign = static_cast<int>((Hx >> 31) & 1u);
    Hx &= 0x7fffffffu;
    if ((FRONTIER_SCRIPT_PLATFORM_MATH & 2) || Hx >= 0x40862E42u) return std::exp(X);
    double Hi = 0.0, Lo = 0.0;
    int K = 0;
    if (Hx > 0x3fd62e42u)
    {
        if (Hx < 0x3FF0A2B2u) { Hi = X - Ln2Hi[Sign]; Lo = Ln2Lo[Sign]; K = 1 - Sign - Sign; }
        else { K = static_cast<int>(InvLn2 * X + HalF[Sign]); const double T = K; Hi = X - T * Ln2Hi[0]; Lo = T * Ln2Lo[0]; }
        X = Hi - Lo;
    }
    else if (Hx < 0x3e300000u) return 1.0 + X;
    const double T = X * X;
    const double TwoPowerK = FromWords(0x3ff00000 + (K << 20), 0u);
    const double C = X - T * (P1 + T * (P2 + T * (P3 + T * (P4 + T * P5))));
    if (K == 0) return 1.0 - ((X * C) / (C - 2.0) - X);
    const double Y = 1.0 - ((Lo - (X * C) / (2.0 - C)) - Hi);
    if (K == 1024) return Y * 2.0 * 8.988465674311579539e307;
    return Y * TwoPowerK;
}
inline double ReferenceAsin(double X)
{
    static const double Pio2Hi = 1.57079632679489655800e+00, Pio2Lo = 6.12323399573676603587e-17, Pio4Hi = 7.85398163397448278999e-01;
    static const double pS0 = 1.66666666666666657415e-01, pS1 = -3.25565818622400915405e-01, pS2 = 2.01212532134862925881e-01, pS3 = -4.00555345006794114027e-02, pS4 = 7.91534994289814532176e-04, pS5 = 3.47933107596021167570e-05;
    static const double qS1 = -2.40339491173441421878e+00, qS2 = 2.02094576023350569471e+00, qS3 = -6.88283971605453293030e-01, qS4 = 7.70381505559019352791e-02;
    const int32_t Hx = HighWord(X);
    const int32_t Ix = Hx & 0x7fffffff;
    if ((FRONTIER_SCRIPT_PLATFORM_MATH & 4) || std::isnan(X)) return std::asin(X);
    if (Ix >= 0x3ff00000)
    {
        if (((Ix - 0x3ff00000) | static_cast<int32_t>(LowWord(X))) == 0) return X * Pio2Hi + X * Pio2Lo;
        return std::numeric_limits<double>::quiet_NaN();
    }
    if (Ix < 0x3fe00000)
    {
        if (Ix < 0x3e400000) return X;
        const double T = X * X;
        const double P = T * (pS0 + T * (pS1 + T * (pS2 + T * (pS3 + T * (pS4 + T * pS5)))));
        const double Q = 1.0 + T * (qS1 + T * (qS2 + T * (qS3 + T * qS4)));
        return X + X * (P / Q);
    }
    double W = 1.0 - std::fabs(X);
    double T = W * 0.5;
    double P = T * (pS0 + T * (pS1 + T * (pS2 + T * (pS3 + T * (pS4 + T * pS5)))));
    double Q = 1.0 + T * (qS1 + T * (qS2 + T * (qS3 + T * qS4)));
    const double S = std::sqrt(T);
    if (Ix >= 0x3FEF3333) { W = P / Q; T = Pio2Hi - (2.0 * (S + S * W) - Pio2Lo); }
    else
    {
        W = WithLowWordZero(S);
        const double C = (T - W * W) / (S + W);
        const double R = P / Q;
        P = 2.0 * S * R - (Pio2Lo - 2.0 * C);
        Q = Pio4Hi - 2.0 * W;
        T = Pio4Hi - (P - Q);
    }
    return Hx > 0 ? T : -T;
}
inline double ReferencePow(double X, double Y)
{
    static const double Bp[2] = { 1.0, 1.5 }, DpH[2] = { 0.0, 5.84962487220764160156e-01 }, DpL[2] = { 0.0, 1.35003920212974897128e-08 };
    static const double L1 = 5.99999999999994648725e-01, L2 = 4.28571428578550184252e-01, L3 = 3.33333329818377432918e-01, L4 = 2.72728123808534006489e-01, L5 = 2.30660745775561754067e-01, L6 = 2.06975017800338417784e-01;
    static const double P1 = 1.66666666666666019037e-01, P2 = -2.77777777770155933842e-03, P3 = 6.61375632143793436117e-05, P4 = -1.65339022054652515390e-06, P5 = 4.13813679705723846039e-08;
    static const double Lg2 = 6.93147180559945286227e-01, Lg2H = 6.93147182464599609375e-01, Lg2L = -1.90465429995776804525e-09, Ovt = 8.0085662595372944372e-17;
    static const double Cp = 9.61796693925975554329e-01, CpH = 9.61796700954437255859e-01, CpL = -7.02846165095275826516e-09;
    if (Y == 0.0) return 1.0;
    if (Y == 1.0) return X;
    if (Y == 2.0) return X * X;
    if (Y == -1.0) return 1.0 / X;
    if (Y == 0.5 && X >= 0.0 && std::isfinite(X)) return std::sqrt(X);
    const int32_t Hy = HighWord(Y);
    int32_t Ix = HighWord(X) & 0x7fffffff;
    if ((FRONTIER_SCRIPT_PLATFORM_MATH & 8) || !(X > 0.0) || !std::isfinite(X) || !std::isfinite(Y) || (Hy & 0x7fffffff) > 0x41e00000 || Ix < 0x00100000) return std::pow(X, Y);
    double Ax = X;
    int32_t N = (Ix >> 20) - 0x3ff;
    const int32_t Fraction = Ix & 0x000fffff;
    int K = 0;
    Ix = Fraction | 0x3ff00000;
    if (Fraction <= 0x3988E) K = 0;
    else if (Fraction < 0xBB67A) K = 1;
    else { K = 0; N += 1; Ix -= 0x00100000; }
    Ax = WithHighWord(Ax, Ix);
    double U = Ax - Bp[K];
    double V = 1.0 / (Ax + Bp[K]);
    const double Ss = U * V;
    const double SH = WithLowWordZero(Ss);
    double TH = FromWords(((Ix >> 1) | 0x20000000) + 0x00080000 + (K << 18), 0u);
    double TL = Ax - (TH - Bp[K]);
    const double SL = V * ((U - SH * TH) - SH * TL);
    double S2 = Ss * Ss;
    double R = S2 * S2 * (L1 + S2 * (L2 + S2 * (L3 + S2 * (L4 + S2 * (L5 + S2 * L6)))));
    R += SL * (SH + Ss);
    S2 = SH * SH;
    TH = WithLowWordZero(3.0 + S2 + R);
    TL = R - ((TH - 3.0) - S2);
    U = SH * TH;
    V = SL * TH + TL * Ss;
    double PH = WithLowWordZero(U + V);
    double PL = V - (PH - U);
    const double ZH = CpH * PH;
    const double ZL = CpL * PH + PL * Cp + DpL[K];
    double T = static_cast<double>(N);
    double T1 = WithLowWordZero(((ZH + ZL) + DpH[K]) + T);
    const double T2 = ZL - (((T1 - T) - DpH[K]) - ZH);
    const double Y1 = WithLowWordZero(Y);
    PL = (Y - Y1) * T1 + Y * T2;
    PH = Y1 * T1;
    double Z = PL + PH;
    int32_t J = HighWord(Z);
    const int32_t I0 = static_cast<int32_t>(LowWord(Z));
    if (J >= 0x40900000)
    {
        if (((J - 0x40900000) | I0) != 0 || PL + Ovt > Z - PH) return std::numeric_limits<double>::infinity();
    }
    else if ((J & 0x7fffffff) >= 0x4090cc00)
    {
        if (((J - static_cast<int32_t>(0xc090cc00u)) | I0) != 0 || PL <= Z - PH) return 0.0;
    }
    const int32_t I = J & 0x7fffffff;
    K = (I >> 20) - 0x3ff;
    N = 0;
    if (I > 0x3fe00000)
    {
        N = J + (0x00100000 >> (K + 1));
        K = ((N & 0x7fffffff) >> 20) - 0x3ff;
        T = FromWords(N & ~(0x000fffff >> K), 0u);
        N = ((N & 0x000fffff) | 0x00100000) >> (20 - K);
        if (J < 0) N = -N;
        PH -= T;
    }
    T = WithLowWordZero(PL + PH);
    U = T * Lg2H;
    V = (PL - (T - PH)) * Lg2 + T * Lg2L;
    Z = U + V;
    const double W = V - (Z - U);
    T = Z * Z;
    T1 = Z - T * (P1 + T * (P2 + T * (P3 + T * (P4 + T * P5))));
    // The browser engine groups this quotient differently from the published algorithm; matching it is what makes the last bit agree
    R = (Z * T1) / ((T1 - 2.0) - (W + Z * W));
    Z = 1.0 - (R - Z);
    J = HighWord(Z) + (N << 20);
    if ((J >> 20) <= 0) return std::scalbn(Z, N);
    return WithHighWord(Z, J);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        OPERATORS
//------------------------------------------------------------------------------------------------------------------------

inline Value Add(const Value& A, const Value& B)
{
    if (A.K == Kind::Number && B.K == Kind::Number) return Value(A.N + B.N);
    if (A.K >= Kind::String || B.K >= Kind::String) return Str(ToStr(A) + ToStr(B));
    return Value(ToNum(A) + ToNum(B));
}
inline Value Sub(const Value& A, const Value& B) { return Value(ToNum(A) - ToNum(B)); }
inline Value Mul(const Value& A, const Value& B) { return Value(ToNum(A) * ToNum(B)); }
inline Value Div(const Value& A, const Value& B) { return Value(ToNum(A) / ToNum(B)); }
inline Value Mod(const Value& A, const Value& B) { return Value(std::fmod(ToNum(A), ToNum(B))); }
inline Value Pow(const Value& A, const Value& B)
{
    const double Base = ToNum(A); const double Exponent = ToNum(B);
    if (std::isnan(Exponent) || (std::fabs(Base) == 1.0 && std::isinf(Exponent))) return Value(std::numeric_limits<double>::quiet_NaN());
    return Value(ReferencePow(Base, Exponent));
}
inline bool BothText(const Value& A, const Value& B) { return A.K == Kind::String && B.K == Kind::String; }
inline bool Lt(const Value& A, const Value& B) { return BothText(A, B) ? AsString(A)->S < AsString(B)->S : ToNum(A) < ToNum(B); }
inline bool Gt(const Value& A, const Value& B) { return BothText(A, B) ? AsString(A)->S > AsString(B)->S : ToNum(A) > ToNum(B); }
inline bool Le(const Value& A, const Value& B) { return BothText(A, B) ? AsString(A)->S <= AsString(B)->S : ToNum(A) <= ToNum(B); }
inline bool Ge(const Value& A, const Value& B) { return BothText(A, B) ? AsString(A)->S >= AsString(B)->S : ToNum(A) >= ToNum(B); }
inline Value BitOr(const Value& A, const Value& B) { return Value(ToInt32(A) | ToInt32(B)); }
inline Value BitAnd(const Value& A, const Value& B) { return Value(ToInt32(A) & ToInt32(B)); }
inline Value BitXor(const Value& A, const Value& B) { return Value(ToInt32(A) ^ ToInt32(B)); }
inline Value Shl(const Value& A, const Value& B) { return Value(static_cast<int32_t>(ToUint32(A) << (ToUint32(B) & 31u))); }
inline Value Shr(const Value& A, const Value& B) { return Value(ToInt32(A) >> (ToUint32(B) & 31u)); }
inline Value UShr(const Value& A, const Value& B) { return Value(ToUint32(A) >> (ToUint32(B) & 31u)); }
inline Value Neg(const Value& A) { return Value(-ToNum(A)); }
inline Value BitNot(const Value& A) { return Value(~ToInt32(A)); }
inline Value PostAdd(Value& Target, double Delta) { const double Old = ToNum(Target); Target = Value(Old + Delta); return Value(Old); }
inline Value PreAdd(Value& Target, double Delta) { Target = Value(ToNum(Target) + Delta); return Target; }

#define FRONTIER_SCRIPT_SEQUENCED(Type, Name) inline Type Name(const P2& Pair) { return Name(Pair.A, Pair.B); }
FRONTIER_SCRIPT_SEQUENCED(Value, Add) FRONTIER_SCRIPT_SEQUENCED(Value, Sub) FRONTIER_SCRIPT_SEQUENCED(Value, Mul) FRONTIER_SCRIPT_SEQUENCED(Value, Div)
FRONTIER_SCRIPT_SEQUENCED(Value, Mod) FRONTIER_SCRIPT_SEQUENCED(Value, Pow) FRONTIER_SCRIPT_SEQUENCED(bool, Lt) FRONTIER_SCRIPT_SEQUENCED(bool, Gt)
FRONTIER_SCRIPT_SEQUENCED(bool, Le) FRONTIER_SCRIPT_SEQUENCED(bool, Ge) FRONTIER_SCRIPT_SEQUENCED(bool, SEq) FRONTIER_SCRIPT_SEQUENCED(Value, BitOr)
FRONTIER_SCRIPT_SEQUENCED(Value, BitAnd) FRONTIER_SCRIPT_SEQUENCED(Value, BitXor) FRONTIER_SCRIPT_SEQUENCED(Value, Shl) FRONTIER_SCRIPT_SEQUENCED(Value, Shr)
FRONTIER_SCRIPT_SEQUENCED(Value, UShr)

//------------------------------------------------------------------------------------------------------------------------
//                                                      TYPED BUFFERS
//------------------------------------------------------------------------------------------------------------------------

inline size_t ElementBytes(TypedKind T)
{
    switch (T)
    {
        case TypedKind::Float64: return 8u;
        case TypedKind::Float32: case TypedKind::Uint32: case TypedKind::Int32: return 4u;
        case TypedKind::Uint16: case TypedKind::Int16: return 2u;
        default: return 1u;
    }
}
inline double TypedRead(const TypedHeap* Held, size_t Index)
{
    const uint8_t* At = Held->B->data() + Held->Off + Index * ElementBytes(Held->T);
    switch (Held->T)
    {
        case TypedKind::Float32: { float X; std::memcpy(&X, At, 4); return X; }
        case TypedKind::Float64: { double X; std::memcpy(&X, At, 8); return X; }
        case TypedKind::Uint8: return *At;
        case TypedKind::Int8: return static_cast<int8_t>(*At);
        case TypedKind::Uint16: { uint16_t X; std::memcpy(&X, At, 2); return X; }
        case TypedKind::Int16: { int16_t X; std::memcpy(&X, At, 2); return X; }
        case TypedKind::Uint32: { uint32_t X; std::memcpy(&X, At, 4); return X; }
        default: { int32_t X; std::memcpy(&X, At, 4); return X; }
    }
}
inline void TypedWrite(TypedHeap* Held, size_t Index, double D)
{
    uint8_t* At = Held->B->data() + Held->Off + Index * ElementBytes(Held->T);
    switch (Held->T)
    {
        case TypedKind::Float32: { const float X = static_cast<float>(D); std::memcpy(At, &X, 4); break; }
        case TypedKind::Float64: { std::memcpy(At, &D, 8); break; }
        case TypedKind::Uint8: case TypedKind::Int8: { *At = static_cast<uint8_t>(ToInt32(D)); break; }
        case TypedKind::Uint16: case TypedKind::Int16: { const uint16_t X = static_cast<uint16_t>(ToInt32(D)); std::memcpy(At, &X, 2); break; }
        default: { const uint32_t X = static_cast<uint32_t>(ToInt32(D)); std::memcpy(At, &X, 4); break; }
    }
}
inline Value AllocateTyped(TypedKind T, size_t Length)
{
    auto* Held = new TypedHeap;
    Held->T = T; Held->Len = Length;
    Held->B = std::make_shared<std::vector<uint8_t>>(Length * ElementBytes(T), uint8_t { 0u });
    return Value(Kind::Typed, Held);
}

inline size_t Length(const Value& V)
{
    switch (V.K)
    {
        case Kind::Array: return AsArray(V)->V.size();
        case Kind::Typed: return AsTyped(V)->Len;
        case Kind::String: return AsString(V)->S.size();
        default: throw ScriptError("Length of a value that is not a sequence");
    }
}
inline Value ElementAt(const Value& V, size_t Index)
{
    switch (V.K)
    {
        case Kind::Array: return Index < AsArray(V)->V.size() ? AsArray(V)->V[Index] : Value();
        case Kind::Typed: return Index < AsTyped(V)->Len ? Value(TypedRead(AsTyped(V), Index)) : Value();
        case Kind::String: return Index < AsString(V)->S.size() ? Str(std::string(1u, AsString(V)->S[Index])) : Value();
        default: throw ScriptError("Element of a value that is not a sequence");
    }
}
inline Value Iter(const Value& V)
{
    if (V.K == Kind::Map || V.K == Kind::Set)
    {
        std::vector<Value> Out;
        for (const auto& Entry : AsMap(V)->E) if (Entry.Live) Out.push_back(V.K == Kind::Set ? Entry.K : MakeArray({ Entry.K, Entry.V }));
        return MakeArray(Out);
    }
    if (V.K != Kind::Array && V.K != Kind::Typed && V.K != Kind::String) throw ScriptError("Value is not iterable");
    return V;
}
inline std::vector<Value> ToVector(const Value& V)
{
    const Value Sequence = Iter(V);
    std::vector<Value> Out;
    const size_t Count = Length(Sequence);
    Out.reserve(Count);
    for (size_t I = 0u; I < Count; ++I) Out.push_back(ElementAt(Sequence, I));
    return Out;
}
inline std::vector<Value> SpreadList(std::initializer_list<SpreadItem> Items)
{
    std::vector<Value> Out;
    for (const SpreadItem& Item : Items)
    {
        if (!Item.Expand) { Out.push_back(Item.V); continue; }
        const std::vector<Value> Expanded = ToVector(Item.V);
        Out.insert(Out.end(), Expanded.begin(), Expanded.end());
    }
    return Out;
}
inline Value RestArgs(Args A, size_t From) { return From < A.C ? MakeArray(std::vector<Value>(A.P + From, A.P + A.C)) : MakeArray(Args()); }
inline Value SliceFrom(const Value& V, size_t From) { std::vector<Value> All = ToVector(V); All.erase(All.begin(), All.begin() + std::min(From, All.size())); return MakeArray(All); }

inline Value NewTyped(TypedKind T, Args A)
{
    const Value& Source = A[0];
    if (Source.K == Kind::Number || Source.K == Kind::Undefined) return AllocateTyped(T, Source.K == Kind::Number ? static_cast<size_t>(Source.N) : 0u);
    if (Source.K == Kind::Typed && AsTyped(Source)->WholeBuffer)
    {
        // A view over shared storage: (buffer, byteOffset, length)
        const size_t Offset = IsUndef(A[1]) ? 0u : static_cast<size_t>(ToNum(A[1]));
        auto* View = new TypedHeap;
        View->T = T; View->B = AsTyped(Source)->B; View->Off = Offset;
        View->Len = IsUndef(A[2]) ? (View->B->size() - Offset) / ElementBytes(T) : static_cast<size_t>(ToNum(A[2]));
        return Value(Kind::Typed, View);
    }
    const std::vector<Value> Items = ToVector(Source);
    Value Out = AllocateTyped(T, Items.size());
    for (size_t I = 0u; I < Items.size(); ++I) TypedWrite(AsTyped(Out), I, ToNum(Items[I]));
    return Out;
}
inline Value Float64Array_of(Args A) { return NewTyped(TypedKind::Float64, { MakeArray(A) }); }

//------------------------------------------------------------------------------------------------------------------------
//                                                     PROPERTY ACCESS
//------------------------------------------------------------------------------------------------------------------------

inline bool AsIndex(const Value& V, size_t& Out)
{
    if (V.K != Kind::Number || !(V.N >= 0.0) || V.N != std::floor(V.N)) return false;
    Out = static_cast<size_t>(V.N);
    return true;
}
inline uint32_t KeyOf(const Value& V) { return Intern(V.K == Kind::String ? AsString(V)->S : ToStr(V)); }

inline Value Get(const Value& O, uint32_t Key)
{
    switch (O.K)
    {
        case Kind::Object:
            for (const ObjectHeap* Level = AsObject(O); Level; Level = Level->Proto.K == Kind::Object ? AsObject(Level->Proto) : nullptr)
                for (const auto& Entry : Level->P) if (Entry.first == Key) return Entry.second;
            return Value();
        case Kind::Array: return Key == RK_length ? Value(AsArray(O)->V.size()) : Value();
        case Kind::String: return Key == RK_length ? Value(AsString(O)->S.size()) : Value();
        case Kind::Typed:
            if (Key == RK_length) return Value(AsTyped(O)->Len);
            if (Key == RK_byteOffset) return Value(AsTyped(O)->Off);
            if (Key == RK_byteLength) return Value(AsTyped(O)->Len * ElementBytes(AsTyped(O)->T));
            if (Key == RK_buffer)
            {
                auto* Whole = new TypedHeap;
                Whole->T = TypedKind::Uint8; Whole->B = AsTyped(O)->B; Whole->Len = Whole->B->size(); Whole->WholeBuffer = true;
                return Value(Kind::Typed, Whole);
            }
            if (Key == RK_constructor) { Value Maker = MakeFn(nullptr); AsFunction(Maker)->TypedConstructor = static_cast<int>(AsTyped(O)->T); return Maker; }
            return Value();
        case Kind::Map: case Kind::Set: return Key == RK_size ? Value(AsMap(O)->LiveCount) : Value();
        case Kind::Undefined: case Kind::Null: throw ScriptError("Cannot read property '" + KeyName(Key) + "' of an absent value");
        default: return Value();
    }
}
inline Value GetQ(const Value& O, uint32_t Key) { return IsNullish(O) ? Value() : Get(O, Key); }

inline Value Set(const Value& O, uint32_t Key, const Value& V)
{
    if (O.K == Kind::Object)
    {
        for (auto& Entry : AsObject(O)->P) if (Entry.first == Key) { Entry.second = V; return V; }
        AsObject(O)->P.emplace_back(Key, V);
        return V;
    }
    if (O.K == Kind::Array && Key == RK_length) { AsArray(O)->V.resize(static_cast<size_t>(ToNum(V))); return V; }
    throw ScriptError("Cannot write property '" + KeyName(Key) + "'");
}
inline Value Set(const P2& Pair, uint32_t Key) { return Set(Pair.A, Key, Pair.B); }

inline Value GetIndex(const Value& O, const Value& I)
{
    size_t Index = 0u;
    switch (O.K)
    {
        case Kind::Array: return AsIndex(I, Index) ? ElementAt(O, Index) : (I.K == Kind::String ? Get(O, KeyOf(I)) : Value());
        case Kind::Typed: case Kind::String: return AsIndex(I, Index) ? ElementAt(O, Index) : (I.K == Kind::String ? Get(O, KeyOf(I)) : Value());
        case Kind::Object: return Get(O, KeyOf(I));
        case Kind::Undefined: case Kind::Null: throw ScriptError("Cannot index an absent value with '" + ToStr(I) + "'");
        default: return Value();
    }
}
inline Value GetIndex(const P2& Pair) { return GetIndex(Pair.A, Pair.B); }
inline Value GetIndexQ(const Value& O, const Value& I) { return IsNullish(O) ? Value() : GetIndex(O, I); }
inline Value GetIndexQ(const P2& Pair) { return GetIndexQ(Pair.A, Pair.B); }

inline Value SetIndex(const Value& O, const Value& I, const Value& V)
{
    size_t Index = 0u;
    if (O.K == Kind::Typed) { if (AsIndex(I, Index) && Index < AsTyped(O)->Len) TypedWrite(AsTyped(O), Index, ToNum(V)); return V; }
    if (O.K == Kind::Array && AsIndex(I, Index))
    {
        auto& Items = AsArray(O)->V;
        if (Index >= Items.size()) Items.resize(Index + 1u);
        Items[Index] = V;
        return V;
    }
    return Set(O, KeyOf(I), V);
}
inline Value SetIndex(const P3& Triple) { return SetIndex(Triple.A, Triple.B, Triple.C); }

inline bool Has(const Value& O, const Value& Key)
{
    if (O.K != Kind::Object) return false;
    const uint32_t Id = KeyOf(Key);
    for (const ObjectHeap* Level = AsObject(O); Level; Level = Level->Proto.K == Kind::Object ? AsObject(Level->Proto) : nullptr)
        for (const auto& Entry : Level->P) if (Entry.first == Id) return true;
    return false;
}
inline bool Has(const P2& Pair) { return Has(Pair.A, Pair.B); }

inline Value MakeObject(std::initializer_list<std::pair<uint32_t, Value>> Entries)
{
    Value Out = NewObject();
    for (const auto& Entry : Entries) Set(Out, Entry.first, Entry.second);
    return Out;
}
inline void Assign(const Value& Target, const Value& Source)
{
    if (IsNullish(Source)) return;
    if (Source.K != Kind::Object) throw ScriptError("Spread of a value that is not an object");
    const auto Entries = AsObject(Source)->P;
    for (const auto& Entry : Entries) Set(Target, Entry.first, Entry.second);
}
inline Value Object_keys(Args A) { std::vector<Value> Out; for (const auto& Entry : AsObject(A[0])->P) Out.push_back(Str(KeyName(Entry.first))); return MakeArray(Out); }
inline Value Object_values(Args A) { std::vector<Value> Out; for (const auto& Entry : AsObject(A[0])->P) Out.push_back(Entry.second); return MakeArray(Out); }
inline Value Object_entries(Args A)
{
    std::vector<Value> Out;
    for (const auto& Entry : AsObject(A[0])->P) Out.push_back(MakeArray({ Str(KeyName(Entry.first)), Entry.second }));
    return MakeArray(Out);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          CALLS
//------------------------------------------------------------------------------------------------------------------------

inline Value Call(const Value& F, const Value& This, Args A)
{
    if (F.K != Kind::Function || !AsFunction(F)->F) throw ScriptError("Called a value that is not a function");
    return AsFunction(F)->F(This, A);
}
inline Value Call(const PlainCall& Packed) { return Call(Packed.F, Packed.T, Packed.A); }
inline Value CallQ(const Value& F, const Value& This, Args A) { return IsNullish(F) ? Value() : Call(F, This, A); }

inline Value MakeClass(Native Constructor, std::initializer_list<std::pair<uint32_t, Value>> Methods)
{
    Value Class = MakeFn(std::move(Constructor));
    AsFunction(Class)->Proto = MakeObject(Methods);
    return Class;
}
inline Value New(const Value& Class, Args A)
{
    if (Class.K != Kind::Function) throw ScriptError("Constructed a value that is not a class");
    if (AsFunction(Class)->TypedConstructor >= 0) return NewTyped(static_cast<TypedKind>(AsFunction(Class)->TypedConstructor), A);
    Value Instance = NewObject();
    AsObject(Instance)->Proto = AsFunction(Class)->Proto;
    AsFunction(Class)->F(Instance, A);
    return Instance;
}

inline std::string MapKey(const Value& K)
{
    switch (K.K)
    {
        case Kind::Number: { const double D = K.N == 0.0 ? 0.0 : K.N; std::string Out(9u, 'n'); std::memcpy(&Out[1], &D, 8); return Out; }
        case Kind::String: return "s" + AsString(K)->S;
        case Kind::Boolean: return K.N != 0.0 ? "b1" : "b0";
        case Kind::Undefined: return "u";
        case Kind::Null: return "l";
        default: { std::string Out(9u, 'p'); std::memcpy(&Out[1], &K.H, sizeof(K.H)); return Out; }
    }
}
inline void MapStore(MapHeap* Held, const Value& K, const Value& V)
{
    const std::string Key = MapKey(K);
    const auto Found = Held->Index.find(Key);
    if (Found != Held->Index.end()) { Held->E[Found->second].V = V; return; }
    Held->Index.emplace(Key, Held->E.size());
    Held->E.push_back({ K, V, true });
    ++Held->LiveCount;
}
inline Value NewMap(Args A)
{
    Value Out(Kind::Map, new MapHeap);
    if (!IsNullish(A[0])) for (const Value& Pair : ToVector(A[0])) MapStore(AsMap(Out), ElementAt(Pair, 0u), ElementAt(Pair, 1u));
    return Out;
}
inline Value NewSet(Args A)
{
    Value Out(Kind::Set, new MapHeap);
    if (!IsNullish(A[0])) for (const Value& Item : ToVector(A[0])) MapStore(AsMap(Out), Item, Value());
    return Out;
}
inline Value MapMethod(const Value& O, uint32_t Key, Args A)
{
    MapHeap* Held = AsMap(O);
    if (Key == RK_set) { MapStore(Held, A[0], A[1]); return O; }
    if (Key == RK_add) { MapStore(Held, A[0], Value()); return O; }
    if (Key == RK_keys || Key == RK_values || Key == RK_entries)
    {
        std::vector<Value> Out;
        for (const auto& Entry : Held->E)
            if (Entry.Live) Out.push_back(Key == RK_keys ? Entry.K : Key == RK_values ? (O.K == Kind::Set ? Entry.K : Entry.V) : MakeArray({ Entry.K, Entry.V }));
        return MakeArray(Out);
    }
    if (Key == RK_clear) { Held->E.clear(); Held->Index.clear(); Held->LiveCount = 0u; return Value(); }
    const auto Found = Held->Index.find(MapKey(A[0]));
    if (Key == RK_has) return Value(Found != Held->Index.end());
    if (Key == RK_get) return Found != Held->Index.end() ? Held->E[Found->second].V : Value();
    if (Key == RK_delete)
    {
        if (Found == Held->Index.end()) return Value(false);
        Held->E[Found->second].Live = false; Held->E[Found->second].V = Value();
        Held->Index.erase(Found); --Held->LiveCount;
        return Value(true);
    }
    throw ScriptError("Unknown keyed-collection method '" + KeyName(Key) + "'");
}

inline size_t ClampIndex(const Value& V, size_t Count, size_t Fallback)
{
    if (IsUndef(V)) return Fallback;
    const double D = std::trunc(ToNum(V));
    if (std::isnan(D)) return 0u;
    if (D < 0) return static_cast<size_t>(std::max(0.0, static_cast<double>(Count) + D));
    return static_cast<size_t>(std::min(D, static_cast<double>(Count)));
}

inline Value ArrayMethod(const Value& O, uint32_t Key, Args A)
{
    ArrayHeap* Held = AsArray(O);
    const Value& F = A[0];
    const Value None;
    if (Key == RK_push) { for (size_t I = 0u; I < A.C; ++I) Held->V.push_back(A.P[I]); return Value(Held->V.size()); }
    if (Key == RK_pop) { if (Held->V.empty()) return Value(); Value Last = Held->V.back(); Held->V.pop_back(); return Last; }
    if (Key == RK_shift) { if (Held->V.empty()) return Value(); Value First = Held->V.front(); Held->V.erase(Held->V.begin()); return First; }
    if (Key == RK_unshift) { Held->V.insert(Held->V.begin(), A.P, A.P + A.C); return Value(Held->V.size()); }
    if (Key == RK_map || Key == RK_filter || Key == RK_forEach || Key == RK_some || Key == RK_every || Key == RK_find || Key == RK_findIndex || Key == RK_flatMap)
    {
        std::vector<Value> Out;
        const size_t Count = Held->V.size();
        for (size_t I = 0u; I < Count && I < Held->V.size(); ++I)
        {
            const Value Item = Held->V[I];
            const Value Result = Call(F, None, { Item, Value(I), O });
            if (Key == RK_map) Out.push_back(Result);
            else if (Key == RK_flatMap) { if (Result.K == Kind::Array) Out.insert(Out.end(), AsArray(Result)->V.begin(), AsArray(Result)->V.end()); else Out.push_back(Result); }
            else if (Key == RK_filter) { if (Truthy(Result)) Out.push_back(Item); }
            else if (Key == RK_some) { if (Truthy(Result)) return Value(true); }
            else if (Key == RK_every) { if (!Truthy(Result)) return Value(false); }
            else if (Key == RK_find) { if (Truthy(Result)) return Item; }
            else if (Key == RK_findIndex) { if (Truthy(Result)) return Value(I); }
        }
        if (Key == RK_some) return Value(false);
        if (Key == RK_every) return Value(true);
        if (Key == RK_find || Key == RK_forEach) return Value();
        if (Key == RK_findIndex) return Value(-1);
        return MakeArray(Out);
    }
    if (Key == RK_slice)
    {
        const size_t Count = Held->V.size();
        const size_t From = ClampIndex(A[0], Count, 0u);
        const size_t To = ClampIndex(A[1], Count, Count);
        return From < To ? MakeArray(std::vector<Value>(Held->V.begin() + From, Held->V.begin() + To)) : MakeArray(Args());
    }
    if (Key == RK_concat)
    {
        std::vector<Value> Out = Held->V;
        for (size_t I = 0u; I < A.C; ++I) { if (A.P[I].K == Kind::Array) Out.insert(Out.end(), AsArray(A.P[I])->V.begin(), AsArray(A.P[I])->V.end()); else Out.push_back(A.P[I]); }
        return MakeArray(Out);
    }
    if (Key == RK_reverse) { std::reverse(Held->V.begin(), Held->V.end()); return O; }
    if (Key == RK_flat)
    {
        std::vector<Value> Out;
        for (const Value& Item : Held->V) { if (Item.K == Kind::Array) Out.insert(Out.end(), AsArray(Item)->V.begin(), AsArray(Item)->V.end()); else Out.push_back(Item); }
        return MakeArray(Out);
    }
    if (Key == RK_splice)
    {
        const size_t Count = Held->V.size();
        const size_t From = ClampIndex(A[0], Count, 0u);
        const size_t Removed = A.C < 2u ? Count - From : static_cast<size_t>(std::min(std::max(0.0, std::trunc(ToNum(A[1]))), static_cast<double>(Count - From)));
        std::vector<Value> Out(Held->V.begin() + From, Held->V.begin() + From + Removed);
        Held->V.erase(Held->V.begin() + From, Held->V.begin() + From + Removed);
        if (A.C > 2u) Held->V.insert(Held->V.begin() + From, A.P + 2, A.P + A.C);
        return MakeArray(Out);
    }
    if (Key == RK_reduce)
    {
        size_t I = 0u;
        Value Sum = A.C >= 2u ? A[1] : Held->V.at(I++);
        for (; I < Held->V.size(); ++I) { const Value Item = Held->V[I]; Sum = Call(F, None, { Sum, Item, Value(I), O }); }
        return Sum;
    }
    if (Key == RK_sort)
    {
        std::vector<Value> Sorted = Held->V;
        if (F.K == Kind::Function) std::stable_sort(Sorted.begin(), Sorted.end(), [&](const Value& L, const Value& R) { return ToNum(Call(F, None, { L, R })) < 0.0; });
        else std::stable_sort(Sorted.begin(), Sorted.end(), [](const Value& L, const Value& R) { return ToStr(L) < ToStr(R); });
        Held->V = Sorted;
        return O;
    }
    if (Key == RK_join) return Str(JoinArray(O, IsUndef(A[0]) ? std::string(",") : ToStr(A[0])));
    if (Key == RK_fill)
    {
        const size_t Count = Held->V.size();
        for (size_t I = ClampIndex(A[1], Count, 0u); I < ClampIndex(A[2], Count, Count); ++I) Held->V[I] = A[0];
        return O;
    }
    if (Key == RK_includes || Key == RK_indexOf)
    {
        for (size_t I = 0u; I < Held->V.size(); ++I)
            if (SEq(Held->V[I], A[0]) || (Key == RK_includes && A[0].K == Kind::Number && Held->V[I].K == Kind::Number && std::isnan(A[0].N) && std::isnan(Held->V[I].N)))
                return Key == RK_includes ? Value(true) : Value(I);
        return Key == RK_includes ? Value(false) : Value(-1);
    }
    throw ScriptError("Unknown array method '" + KeyName(Key) + "'");
}

inline Value TypedMethod(const Value& O, uint32_t Key, Args A)
{
    TypedHeap* Held = AsTyped(O);
    if (Key == RK_set)
    {
        const std::vector<Value> Items = ToVector(A[0]);
        const size_t Offset = IsUndef(A[1]) ? 0u : static_cast<size_t>(ToNum(A[1]));
        if (Offset + Items.size() > Held->Len) throw ScriptError("Typed buffer write out of range");
        for (size_t I = 0u; I < Items.size(); ++I) TypedWrite(Held, Offset + I, ToNum(Items[I]));
        return Value();
    }
    if (Key == RK_subarray || Key == RK_slice)
    {
        const size_t From = ClampIndex(A[0], Held->Len, 0u);
        const size_t To = std::max(From, ClampIndex(A[1], Held->Len, Held->Len));
        if (Key == RK_subarray)
        {
            auto* View = new TypedHeap;
            View->T = Held->T; View->B = Held->B; View->Off = Held->Off + From * ElementBytes(Held->T); View->Len = To - From;
            return Value(Kind::Typed, View);
        }
        Value Out = AllocateTyped(Held->T, To - From);
        std::memcpy(AsTyped(Out)->B->data(), Held->B->data() + Held->Off + From * ElementBytes(Held->T), (To - From) * ElementBytes(Held->T));
        return Out;
    }
    if (Key == RK_fill)
    {
        for (size_t I = ClampIndex(A[1], Held->Len, 0u); I < ClampIndex(A[2], Held->Len, Held->Len); ++I) TypedWrite(Held, I, ToNum(A[0]));
        return O;
    }
    if (Key == RK_join || Key == RK_map || Key == RK_forEach || Key == RK_reduce || Key == RK_some || Key == RK_every || Key == RK_indexOf) return ArrayMethod(MakeArray(ToVector(O)), Key, A);
    throw ScriptError("Unknown typed buffer method '" + KeyName(Key) + "'");
}

inline Value StringMethod(const Value& O, uint32_t Key, Args A)
{
    const std::string& Text = AsString(O)->S;
    if (Key == RK_toString) return O;
    if (Key == RK_padStart)
    {
        const size_t Target = static_cast<size_t>(ToNum(A[0]));
        const std::string Filler = IsUndef(A[1]) ? std::string(" ") : ToStr(A[1]);
        std::string Pad;
        while (!Filler.empty() && Text.size() + Pad.size() < Target) Pad += Filler;
        if (Text.size() < Target) Pad.resize(Target - Text.size());
        return Str(Pad + Text);
    }
    if (Key == RK_charCodeAt)
    {
        const size_t Index = IsUndef(A[0]) ? 0u : static_cast<size_t>(ToNum(A[0]));
        return Index < Text.size() ? Value(static_cast<unsigned char>(Text[Index])) : Value(std::numeric_limits<double>::quiet_NaN());
    }
    if (Key == RK_split)
    {
        std::vector<Value> Out;
        const std::string Separator = ToStr(A[0]);
        if (Separator.empty()) { for (const char Character : Text) Out.push_back(Str(std::string(1u, Character))); return MakeArray(Out); }
        size_t From = 0u;
        for (size_t At = Text.find(Separator); At != std::string::npos; At = Text.find(Separator, From)) { Out.push_back(Str(Text.substr(From, At - From))); From = At + Separator.size(); }
        Out.push_back(Str(Text.substr(From)));
        return MakeArray(Out);
    }
    if (Key == RK_slice)
    {
        const size_t From = ClampIndex(A[0], Text.size(), 0u);
        const size_t To = ClampIndex(A[1], Text.size(), Text.size());
        return Str(From < To ? Text.substr(From, To - From) : std::string());
    }
    if (Key == RK_toUpperCase) { std::string Out = Text; for (char& Character : Out) Character = static_cast<char>(std::toupper(static_cast<unsigned char>(Character))); return Str(Out); }
    if (Key == RK_includes) return Value(Text.find(ToStr(A[0])) != std::string::npos);
    if (Key == RK_startsWith) return Value(Text.rfind(ToStr(A[0]), 0u) == 0u);
    if (Key == RK_indexOf) { const size_t At = Text.find(ToStr(A[0])); return At == std::string::npos ? Value(-1) : Value(At); }
    throw ScriptError("Unknown text method '" + KeyName(Key) + "'");
}

inline Value NumberMethod(const Value& O, uint32_t Key, Args A)
{
    if (Key == RK_toString)
    {
        const int Radix = IsUndef(A[0]) ? 10 : static_cast<int>(ToNum(A[0]));
        if (Radix == 10 || O.N != std::floor(O.N)) return Str(NumToStr(O.N));
        uint64_t Whole = static_cast<uint64_t>(std::fabs(O.N));
        std::string Out;
        do { Out.insert(Out.begin(), "0123456789abcdefghijklmnopqrstuvwxyz"[Whole % static_cast<uint64_t>(Radix)]); Whole /= static_cast<uint64_t>(Radix); } while (Whole);
        return Str(O.N < 0 ? "-" + Out : Out);
    }
    if (Key == RK_toFixed)
    {
        char Buffer[400];
        const auto Result = std::to_chars(Buffer, Buffer + sizeof(Buffer), O.N, std::chars_format::fixed, IsUndef(A[0]) ? 0 : static_cast<int>(ToNum(A[0])));
        return Str(std::string(Buffer, Result.ptr));
    }
    throw ScriptError("Unknown number method '" + KeyName(Key) + "'");
}

inline Value CallMethod(const Value& O, uint32_t Key, Args A)
{
    switch (O.K)
    {
        case Kind::Object:
        {
            const Value F = Get(O, Key);
            if (F.K != Kind::Function) throw ScriptError("Method '" + KeyName(Key) + "' is absent");
            return AsFunction(F)->F(O, A);
        }
        case Kind::Array: return ArrayMethod(O, Key, A);
        case Kind::Typed: return TypedMethod(O, Key, A);
        case Kind::String: return StringMethod(O, Key, A);
        case Kind::Number: return NumberMethod(O, Key, A);
        case Kind::Map: case Kind::Set: return MapMethod(O, Key, A);
        default: throw ScriptError("Cannot call method '" + KeyName(Key) + "' on this value");
    }
}
inline Value CallMethod(const MethodCall& Packed) { return CallMethod(Packed.O, Packed.K, Packed.A); }
inline Value CallMethodQ(const Value& O, uint32_t Key, Args A) { return IsNullish(O) ? Value() : CallMethod(O, Key, A); }
inline Value CallMethodQ(const MethodCall& Packed) { return CallMethodQ(Packed.O, Packed.K, Packed.A); }

//------------------------------------------------------------------------------------------------------------------------
//                                                    STANDARD LIBRARY
//------------------------------------------------------------------------------------------------------------------------

inline Value Math_sin(Args A) { return Value(ReferenceSin(ToNum(A[0]))); }
inline Value Math_cos(Args A) { return Value(ReferenceCos(ToNum(A[0]))); }
inline Value Math_tan(Args A) { return Value(std::tan(ToNum(A[0]))); }
inline Value Math_asin(Args A) { return Value(ReferenceAsin(ToNum(A[0]))); }
inline Value Math_acos(Args A) { return Value(std::acos(ToNum(A[0]))); }
// Arc tangent as the browser engine evaluates it (fdlibm), so results that leave the generator as 64-bit numbers agree in the last bit
inline double ReferenceAtan(double X)
{
    static const double High[] = { 4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00 };
    static const double Low[]  = { 2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17 };
    static const double T[]    = { 3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
                                   9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
                                   4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02 };
    uint64_t Bits; std::memcpy(&Bits, &X, 8);
    const int32_t  Upper     = static_cast<int32_t>(Bits >> 32);
    const int32_t  Magnitude = Upper & 0x7fffffff;
    int Segment = -1;
    if (Magnitude >= 0x44100000)
    {
        if (std::isnan(X)) return X + X;
        return Upper > 0 ? High[3] + Low[3] : -High[3] - Low[3];
    }
    if (Magnitude < 0x3fdc0000) { if (Magnitude < 0x3e200000) return X; }
    else
    {
        X = std::fabs(X);
        if (Magnitude < 0x3ff30000)
        {
            if (Magnitude < 0x3fe60000) { Segment = 0; X = (2.0 * X - 1.0) / (2.0 + X); }
            else { Segment = 1; X = (X - 1.0) / (X + 1.0); }
        }
        else if (Magnitude < 0x40038000) { Segment = 2; X = (X - 1.5) / (1.0 + 1.5 * X); }
        else { Segment = 3; X = -1.0 / X; }
    }
    const double Z = X * X;
    const double W = Z * Z;
    const double S1 = Z * (T[0] + W * (T[2] + W * (T[4] + W * (T[6] + W * (T[8] + W * T[10])))));
    const double S2 = W * (T[1] + W * (T[3] + W * (T[5] + W * (T[7] + W * T[9]))));
    if (Segment < 0) return X - X * (S1 + S2);
    const double Out = High[Segment] - ((X * (S1 + S2) - Low[Segment]) - X);
    return Upper < 0 ? -Out : Out;
}
inline double ReferenceAtan2(double Y, double X)
{
    static const double Tiny = 1.0e-300, HalfPi = 1.5707963267948965580e+00, Pi = 3.1415926535897931160e+00, PiLow = 1.2246467991473531772e-16;
    if (std::isnan(X) || std::isnan(Y)) return X + Y;
    if (X == 1.0) return ReferenceAtan(Y);
    uint64_t Bx, By; std::memcpy(&Bx, &X, 8); std::memcpy(&By, &Y, 8);
    const int32_t Hx = static_cast<int32_t>(Bx >> 32), Hy = static_cast<int32_t>(By >> 32);
    const int32_t Ix = Hx & 0x7fffffff, Iy = Hy & 0x7fffffff;
    int Quadrant = ((Hy >> 31) & 1) | ((Hx >> 30) & 2);
    if (Y == 0.0) { switch (Quadrant) { case 0: case 1: return Y; case 2: return Pi + Tiny; default: return -Pi - Tiny; } }
    if (X == 0.0) return Hy < 0 ? -HalfPi - Tiny : HalfPi + Tiny;
    if (std::isinf(X) || std::isinf(Y)) return std::atan2(Y, X);
    const int32_t Spread = (Iy - Ix) >> 20;
    double Z;
    if (Spread > 60) { Z = HalfPi + 0.5 * PiLow; Quadrant &= 1; }
    else if (Hx < 0 && Spread < -60) Z = 0.0;
    else Z = ReferenceAtan(std::fabs(Y / X));
    switch (Quadrant)
    {
        case 0: return Z;
        case 1: return -Z;
        case 2: return Pi - (Z - PiLow);
        default: return (Z - PiLow) - Pi;
    }
}
inline Value Math_atan(Args A) { return Value(ReferenceAtan(ToNum(A[0]))); }
inline Value Math_atan2(Args A) { return Value(ReferenceAtan2(ToNum(A[0]), ToNum(A[1]))); }
inline Value Math_exp(Args A) { return Value(ReferenceExp(ToNum(A[0]))); }
inline Value Math_log(Args A) { return Value(std::log(ToNum(A[0]))); }
inline Value Math_pow(Args A) { return Pow(A[0], A[1]); }
inline Value Math_sqrt(Args A) { return Value(std::sqrt(ToNum(A[0]))); }
inline Value Math_abs(Args A) { return Value(std::fabs(ToNum(A[0]))); }
inline Value Math_floor(Args A) { return Value(std::floor(ToNum(A[0]))); }
inline Value Math_ceil(Args A) { return Value(std::ceil(ToNum(A[0]))); }
inline Value Math_trunc(Args A) { return Value(std::trunc(ToNum(A[0]))); }
inline Value Math_round(Args A) { const double X = ToNum(A[0]); const double Lower = std::floor(X); return Value(X - Lower >= 0.5 ? Lower + 1.0 : Lower); }
inline Value Math_sign(Args A) { const double X = ToNum(A[0]); return Value(X > 0 ? 1.0 : X < 0 ? -1.0 : X); }
inline Value Math_imul(Args A) { return Value(static_cast<int32_t>(ToUint32(A[0]) * ToUint32(A[1]))); }
inline Value Math_min(Args A)
{
    double Out = std::numeric_limits<double>::infinity();
    for (size_t I = 0u; I < A.C; ++I)
    {
        const double X = ToNum(A.P[I]);
        if (std::isnan(X)) return Value(X);
        if (X < Out || (X == 0.0 && Out == 0.0 && std::signbit(X))) Out = X;
    }
    return Value(Out);
}
inline Value Math_max(Args A)
{
    double Out = -std::numeric_limits<double>::infinity();
    for (size_t I = 0u; I < A.C; ++I)
    {
        const double X = ToNum(A.P[I]);
        if (std::isnan(X)) return Value(X);
        if (X > Out || (X == 0.0 && Out == 0.0 && !std::signbit(X))) Out = X;
    }
    return Value(Out);
}
// Scaled, compensated sum: the same sequence of operations the browser engine performs, so the last bit agrees
inline Value Math_hypot(Args A)
{
    if (A.C == 0u) return Value(0.0);
    std::vector<double> Magnitudes(A.C, 0.0);
    bool   Invalid = false;
    double Largest = 0.0;
    for (size_t I = 0u; I < A.C; ++I)
    {
        const double X = ToNum(A.P[I]);
        if (std::isnan(X)) { Invalid = true; continue; }
        Magnitudes[I] = std::fabs(X);
        if (Magnitudes[I] > Largest) Largest = Magnitudes[I];
    }
    if (std::isinf(Largest)) return Value(Largest);
    if (Invalid) return Value(std::numeric_limits<double>::quiet_NaN());
    if (Largest == 0.0) return Value(0.0);
    double Sum = 0.0; double Compensation = 0.0;
    for (size_t I = 0u; I < A.C; ++I)
    {
        const double Scaled = Magnitudes[I] / Largest;
        const double Summand = Scaled * Scaled - Compensation;
        const double Preliminary = Sum + Summand;
        Compensation = (Preliminary - Sum) - Summand;
        Sum = Preliminary;
    }
    return Value(std::sqrt(Sum) * Largest);
}
inline Value Number_isNaN(Args A) { return Value(A[0].K == Kind::Number && std::isnan(A[0].N)); }
inline Value Number_isFinite(Args A) { return Value(A[0].K == Kind::Number && std::isfinite(A[0].N)); }
inline Value Array_isArray(Args A) { return Value(A[0].K == Kind::Array); }
inline Value Array_from(Args A)
{
    std::vector<Value> Items;
    if (A[0].K == Kind::Object) Items.assign(static_cast<size_t>(ToNum(Get(A[0], RK_length))), Value());
    else Items = ToVector(A[0]);
    if (A[1].K == Kind::Function) for (size_t I = 0u; I < Items.size(); ++I) Items[I] = Call(A[1], Value(), { Items[I], Value(I) });
    return MakeArray(Items);
}
inline Value Concat(Args A) { std::string Out; for (size_t I = 0u; I < A.C; ++I) Out += ToStr(A.P[I]); return Str(Out); }
inline bool  RegexTest(const char* Pattern, const Value& Subject)
{
    if (std::strcmp(Pattern, "/[A-Z&]/") != 0) throw ScriptError("Unsupported pattern");
    if (Subject.K != Kind::String) return false;
    for (const char Character : AsString(Subject)->S) if ((Character >= 'A' && Character <= 'Z') || Character == '&') return true;
    return false;
}
inline void JsonWrite(const Value& V, std::string& Out)
{
    switch (V.K)
    {
        case Kind::Number: Out += std::isfinite(V.N) ? NumToStr(V.N) : "null"; break;
        case Kind::Boolean: Out += V.N != 0.0 ? "true" : "false"; break;
        case Kind::String:
            Out += '"';
            for (const char Character : AsString(V)->S)
            {
                if (Character == '"' || Character == '\\') { Out += '\\'; Out += Character; }
                else if (Character == '\n') Out += "\\n";
                else Out += Character;
            }
            Out += '"';
            break;
        case Kind::Array:
            Out += '[';
            for (size_t I = 0u; I < AsArray(V)->V.size(); ++I) { if (I) Out += ','; JsonWrite(AsArray(V)->V[I], Out); }
            Out += ']';
            break;
        case Kind::Object:
        {
            Out += '{';
            bool First = true;
            for (const auto& Entry : AsObject(V)->P)
            {
                if (Entry.second.K == Kind::Undefined || Entry.second.K == Kind::Function) continue;
                if (!First) Out += ',';
                First = false;
                Out += '"' + KeyName(Entry.first) + "\":";
                JsonWrite(Entry.second, Out);
            }
            Out += '}';
            break;
        }
        default: Out += "null"; break;
    }
}
inline Value JSON_stringify(Args A) { std::string Out; JsonWrite(A[0], Out); return Str(Out); }
inline Value TextEncode(const Value& V)
{
    const std::string Text = ToStr(V);
    Value Out = AllocateTyped(TypedKind::Uint8, Text.size());
    if (!Text.empty()) std::memcpy(AsTyped(Out)->B->data(), Text.data(), Text.size());
    return Out;
}

} // namespace Frontier::GeometrySpace::RollingStock::Script
