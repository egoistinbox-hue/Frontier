/*============================================================================================================================================
                                                            LANTERNGENERATOR.CPP
============================================================================================================================================*/
// 🧩 Lantern register, programme selection and the construction shared by the framed bodies

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternLibrary.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        REGISTER
//------------------------------------------------------------------------------------------------------------------------

namespace
{

using P = LanternProgramme;
using C = LanternCategory;
using S = SupportCategory;

constexpr std::array<LanternDescriptor, LanternProgrammeCount> Register {{
    { P::HexagonalPalace,    C::Palace,     "hex",        "Hexagonal palace lantern",      "六角宫灯",   "Beijing",                  S::Suspension },
    { P::SpinedPalace,       C::Palace,     "spined",     "Dragon-spine lantern",          "龙首宫灯",   "Beijing",                  S::Suspension },
    { P::OctagonalLattice,   C::Palace,     "octagon",    "Octagonal lattice lantern",     "八角宫灯",   "Beijing",                  S::Suspension },
    { P::RibbedOctagon,      C::Palace,     "ribbed",     "Octagonal ribbed lantern",      "八角宫灯",   "Beijing",                  S::Suspension },
    { P::RamsHorn,           C::Palace,     "horn",       "Ram's-horn lantern",            "羊角灯",     "Nanjing and Beijing",      S::Suspension },
    { P::InterlockedLozenge, C::Palace,     "fangsheng",  "Interlocked-lozenge lantern",   "方胜宫灯",   "Beijing and Suzhou",       S::Suspension },
    { P::PagodaTower,        C::Ceremonial, "pagoda",     "Pagoda lantern",                "宝塔灯",     "Jiangnan",                 S::Suspension },
    { P::SatelliteBearer,      C::Ceremonial, "mother",     "Mother-and-child lantern",      "子母灯",     "China",                    S::Suspension },
    { P::RitualCanopy,        C::Ceremonial, "canopy",     "State canopy lantern",          "华盖灯",     "Northern China",           S::Suspension },
    { P::TrottingHorse,      C::Ceremonial, "zoumadeng",  "Trotting-horse lamp",           "走马灯",     "China",                    S::Suspension },
    { P::LotusOffering,      C::Ceremonial, "lotus",      "Lotus lantern",                 "莲花灯",     "China",                    S::Suspension },
    { P::ObonKiriko,         C::Ceremonial, "kiriko",     "Obon cut-corner lantern",       "切子灯籠",   "Japan",                    S::Suspension },
    { P::WeddingSilk,        C::Ceremonial, "cheongsa",   "Korean wedding lantern",        "청사초롱",   "Korea",                    S::Suspension },
    { P::WovenGate,          C::Facade,     "gate",       "Woven surname lantern",         "竹编字姓灯", "Southern Fujian, Taiwan",  S::Suspension },
    { P::HuizhouFish,        C::Facade,     "fish",       "Huizhou fish lantern",          "鱼灯",       "Huizhou, Anhui",           S::Suspension },
    { P::HoiAnSilk,          C::Facade,     "hoian",      "Hội An silk lantern",           "đèn lồng Hội An", "Hội An, Vietnam",     S::Suspension },
    { P::BowPaper,           C::Facade,     "chochin",    "Bow-hung paper lantern",        "弓張提灯",   "Japan",                    S::Suspension },
    { P::GifuPaper,          C::Facade,     "gifu",       "Gifu painted lantern",          "岐阜提灯",   "Gifu, Japan",              S::Suspension },
    { P::LanternString,      C::Facade,     "string",     "Lantern string",                "串灯",       "China",                    S::Suspension },
    { P::DragonBracket,      C::Facade,     "bracket",    "Dragon-bracket gate lantern",   "挑灯",       "China",                    S::Wall },
    { P::WallOriel,          C::Facade,     "oriel",      "Half-octagon wall lantern",     "壁灯",       "China",                    S::Wall },
    { P::HangingBronze,      C::Facade,     "tsuridoro",  "Hanging bronze lantern",        "釣燈籠",     "Nara, Japan",              S::Suspension },
    { P::PalaceRoadLamp,     C::Street,     "road",       "Palace road lamp",              "宫路灯",     "Forbidden City, Beijing",  S::Ground },
    { P::ImperialSquare,     C::Street,     "imperial",   "Imperial square lamp",          "石座铜路灯", "Beijing",                  S::Ground },
    { P::TwinArmMast,        C::Street,     "mast",       "Twin-arm street lamp",          "挑杆灯",     "Northern China",           S::Ground },
    { P::DragonMast,         C::Street,     "dragonmast", "Dragon-arm lantern mast",       "灯杆",       "Northern China",           S::Ground },
    { P::KasugaStone,        C::Street,     "kasuga",     "Kasuga stone lantern",          "春日燈籠",   "Nara, Japan",              S::Ground },
    { P::StreetCorner,       C::Street,     "tsuji",      "Edo street-corner lamp",        "辻行灯",     "Edo, now Tokyo",           S::Ground },
}};

using Constructor = void (*)(LanternBench&);

constexpr std::array<Constructor, LanternProgrammeCount> Constructors {{
    ConstructHexagonalPalace, ConstructSpinedPalace, ConstructOctagonalLattice, ConstructRibbedOctagon, ConstructRamsHorn, ConstructInterlockedLozenge,
    ConstructPagodaTower, ConstructSatelliteBearer, ConstructRitualCanopy, ConstructTrottingHorse, ConstructLotusOffering, ConstructObonKiriko, ConstructWeddingSilk,
    ConstructWovenGate, ConstructHuizhouFish, ConstructHoiAnSilk, ConstructBowPaper, ConstructGifuPaper, ConstructLanternString, ConstructDragonBracket, ConstructWallOriel, ConstructHangingBronze,
    ConstructPalaceRoadLamp, ConstructImperialSquare, ConstructTwinArmMast, ConstructDragonMast, ConstructKasugaStone, ConstructStreetCorner
}};

} // namespace

std::span<const LanternDescriptor> QueryLanternRegister() noexcept { return Register; }

const LanternDescriptor& DescribeLantern(LanternProgramme Programme) noexcept { return Register[std::min<size_t>(static_cast<size_t>(Programme), LanternProgrammeCount - 1u)]; }

const LanternDescriptor* ResolveLantern(std::string_view Token) noexcept
{
    for (const LanternDescriptor& Entry : Register) if (Token == Entry.Token) return &Entry;
    return nullptr;
}

LanternWork ConstructLantern(LanternProgramme Programme, uint32_t Seed)
{
    const LanternDescriptor& Descriptor = DescribeLantern(Programme);
    LanternWork              Work((static_cast<uint64_t>(Programme) + 1ull) * 0x9E3779B97F4A7C15ull + Seed);
    Work.Assembly.Title     = Descriptor.Title;
    Work.Assembly.Programme = std::string(Descriptor.Native) + ", " + Descriptor.Origin;
    Work.Assembly.OpenVolume({}, {});
    LanternBench Bench(Work);
    Bench.Joinery.Group = Work.Assembly.IssueGroup();
    Constructors[static_cast<size_t>(Descriptor.Programme)](Bench);
    return Work;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    SHARED CONSTRUCTION
//------------------------------------------------------------------------------------------------------------------------

void AdmitPrismBody(JoineryBench& Bench, const PlanFigure& Plan, const PrismSpecification& Specification)
{
    const float Low = Specification.Low, High = Specification.High, B = Specification.PostBreadth;
    const float Rise   = std::max(1.0e-4f, High - Low);
    const auto  Offset = [&](float Height) { return Specification.UpperOffset * (Height - Low) / Rise; };
    AdmitPosts(Bench, Plan, Offset(Low - Specification.PostFoot), Low - Specification.PostFoot, High + Specification.PostHead, B, Offset(High + Specification.PostHead));

    std::vector<float> Heights { Low, High };
    if (Specification.FootBand > 0.0f) Heights.push_back(Low + Specification.FootBand);
    if (Specification.HeadBand > 0.0f) Heights.push_back(High - Specification.HeadBand);
    std::sort(Heights.begin(), Heights.end());
    for (const float Height : Heights) AdmitRails(Bench, Plan, Offset(Height), Height, B * 0.80f, B * 0.92f, true, Height == Low || Height == High);

    for (uint32_t Side = 0u; Side < Plan.CountCorners(); ++Side)
    {
        for (size_t Tier = 0u; Tier + 1u < Heights.size(); ++Tier)
        {
            const float     Lower = Heights[Tier], Upper = Heights[Tier + 1u];
            const bool      Field = Specification.FootBand > 0.0f ? Tier == 1u : Tier == 0u;
            const PlaneSeat Foot  = Plan.SeatSide(Side, Offset(Lower) - B * 0.28f, Lower), Head = Plan.SeatSide(Side, Offset(Upper) - B * 0.28f, Upper);
            PlaneSeat       Seat  = Foot;
            Seat.Origin           = (Foot.Origin + Head.Origin) * 0.5f;
            Seat.Upright          = NormalizeAxis(Head.Origin - Foot.Origin, { 0.0f, 0.0f, 1.0f });
            Seat.Outward          = EvaluateCross(Seat.Right, Seat.Upright);
            const float   LowerBreadth = Plan.MeasureSide(Side, Offset(Lower)) - B * 0.6f, UpperBreadth = Plan.MeasureSide(Side, Offset(Upper)) - B * 0.6f, Height = EvaluateLength(Head.Origin - Foot.Origin);
            const MotifCategory Motif  = Field && !Specification.FieldLatticed && !Specification.Motifs.empty() ? Specification.Motifs[Side % Specification.Motifs.size()] : MotifCategory::Plain;
            AdmitPane(Bench, Seat, LowerBreadth, UpperBreadth, Height, B * 0.22f, Field ? Specification.FieldSkin : Specification.BandSkin, Motif);
            if (Field && !Specification.FieldLatticed) continue;
            AdmitLattice(Bench, Seat.Shift(0.0f, 0.0f, B * 0.30f), std::min(LowerBreadth, UpperBreadth), Height - B * 0.7f, Field ? Specification.FieldLattice : Specification.BandLattice, B * 0.21f, B * 0.46f);
        }
    }
    AdmitBoard(Bench, Plan, -B * 0.1f, Low - B * 0.72f, B * 0.85f);
    if (!Specification.CarvingEnabled) return;
    AdmitAprons(Bench, Plan, 0.0f, Low - B * 0.36f, Specification.PostFoot * 0.86f, B * 0.5f);
    AdmitSpandrels(Bench, Plan, Offset(High - Specification.HeadBand) + B * 0.18f, High - Specification.HeadBand - B * 0.36f, B * 2.2f, B);
    AdmitPostDrops(Bench, Plan, Offset(Low - Specification.PostFoot), Low - Specification.PostFoot, B * 0.6f);
}

void AdmitBoss(JoineryBench& Bench, const PlanFigure& Plan, float SpokeOffset, float SpokeHeight, float Top, float Radius)
{
    AdmitSpokes(Bench, Plan, 0.0f, SpokeOffset, SpokeHeight, Radius * 0.36f, Radius * 0.42f);
    const float Rise = Top - SpokeHeight;
    AdmitTurning(Bench, "Boss", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 9> { Axis2D { Radius * 0.22f, SpokeHeight - Radius }, { Radius * 0.45f, SpokeHeight - Radius * 0.45f }, { Radius * 0.62f, SpokeHeight }, { Radius * 0.42f, SpokeHeight + Rise * 0.22f }, { Radius * 0.36f, SpokeHeight + Rise * 0.55f }, { Radius * 0.52f, Top - Radius * 1.6f }, { Radius, Top - Radius }, { Radius * 1.05f, Top - Radius * 0.4f }, { Radius * 0.85f, Top } }, Bench.Timber, StockCategory::TurnedTimber, { 28u, 0u, 0.0f });
}

void AdmitBodyLight(LanternBench& Bench, float Seat, float Height, float EnvelopeRadius, float Intensity)
{
    Bench.AppendLight(AdmitCandle(Bench.Joinery, { 0.0f, 0.0f, Seat }, Height, std::clamp(Height * 0.15f, 0.006f, 0.016f)), EnvelopeRadius, Intensity);
}

void AdmitCentreTassel(JoineryBench& Bench, float Height, float CapRadius, float ThreadLength, Axis3D Pigment, float KnotSize)
{
    const float R = CapRadius;
    AdmitTurning(Bench, "Centre drop", { 0.0f, 0.0f, Height }, std::array<Axis2D, 8> { Axis2D { R * 0.12f, -R * 1.45f }, { R * 0.22f, -R * 1.38f }, { R * 0.55f, -R * 1.10f }, { R * 0.66f, -R * 0.80f }, { R * 0.34f, -R * 0.55f }, { R * 0.88f, -R * 0.24f }, { R * 0.88f, 0.0f }, { R * 0.6f, R * 0.06f } }, Bench.Accent, StockCategory::CastMetal, { 26u, 0u, 0.0f });
    TasselSpecification Tassel {};
    Tassel.CordLength   = 0.045f;
    Tassel.KnotSize     = KnotSize;
    Tassel.CapRadius    = R;
    Tassel.ThreadLength = ThreadLength;
    Tassel.ThreadCount  = 90u;
    Tassel.Pigment      = Pigment;
    AdmitTassel(Bench, { 0.0f, 0.0f, Height - R * 1.42f }, Tassel);
}

} // namespace Frontier::GeometrySpace::EastAsian
