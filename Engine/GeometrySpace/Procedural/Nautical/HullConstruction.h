/*============================================================================================================================================
                                                           HULLCONSTRUCTION.H
============================================================================================================================================*/
// 🧩 Shared construction plan (decks, ports, hatches, structural cells) and the builders that lay down hull, decks, joinery and castles

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/HullForm.h"
#include "Engine/GeometrySpace/Procedural/Nautical/TimberLedger.h"

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

enum class DeckCategory : uint8_t { Hold, Berth, Gun, Weather, Quarter, Poop, Fore };

struct DeckLevel
{
    std::string           Key      {};                     // [-]   - Stable deck letter used in cell names
    DeckCategory          Category = DeckCategory::Weather;
    double                Offset   = 0.0;                  // [m]   - Height above the deck line
    double                Low = 0.0, High = 1.0;           // [0-1] - Stations covered
    std::optional<double> Flat     {};                     // [m]   - Absolute height of a level floor
};

struct PortOpening
{
    double           t = 0.0, x = 0.0, Half = 0.0;         // [0-1], [m], [m]
    double           Low = 0.0, High = 0.0;                // [m]   - Sill and head above the deck line
    const DeckLevel* Deck   = nullptr;
    bool             Lidded = false;
    double           Scale  = 1.0;                         // [-]
};

struct HatchOpening { double x0 = 0.0, x1 = 0.0, Half = 0.0; };
struct WallOpening { double y0 = 0.0, y1 = 0.0, z0 = 0.0, z1 = 0.0; bool Glazed = false; };

inline constexpr double PlankWidth = 0.24; // [m] - Deck strakes

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Everything the builders agree on before any timber is cut.
class ConstructionPlan
{
public:
    using CellNaming = std::function<std::string(const Axis3&)>;

    explicit ConstructionPlan(const VesselSpecification& Specification);
    ConstructionPlan(const ConstructionPlan&)            = delete;
    ConstructionPlan& operator=(const ConstructionPlan&) = delete;

    [[nodiscard]] double           Floor(const DeckLevel& Deck, double t) const noexcept;
    [[nodiscard]] double           Camber(double y, double b) const noexcept;
    [[nodiscard]] double           FloorAt(const DeckLevel& Deck, double x, double y = 0.0) const noexcept;
    [[nodiscard]] const DeckLevel& TopDeck(double t) const noexcept;
    [[nodiscard]] const DeckLevel* QueryDeck(DeckCategory Category) const noexcept;
    [[nodiscard]] double           Station(double x) const noexcept { return Form.StationAt(x, Form.Spec.Freeboard); }

    // Structural cells: names a position by station bin and girth, deck patch or backbone length
    [[nodiscard]] int         Bin(double t) const noexcept;
    [[nodiscard]] std::string SkinKey(const Axis3& C) const;
    [[nodiscard]] std::string KeelKey(const Axis3& C) const;
    [[nodiscard]] std::string DeckKey(const DeckLevel& Deck, const Axis3& C) const;
    [[nodiscard]] CellNaming  NameSkin() const { return [this](const Axis3& C) { return SkinKey(C); }; }
    [[nodiscard]] CellNaming  NameKeel() const { return [this](const Axis3& C) { return KeelKey(C); }; }
    [[nodiscard]] CellNaming  NameDeck(const DeckLevel& Deck) const { return [this, Entry = &Deck](const Axis3& C) { return DeckKey(*Entry, C); }; }

    void Fasten(const std::string& KeyA, const std::string& KeyB, double Area, const Axis3& Place, const char* Label);

    HullForm                  Form;
    SeededStream              Random;
    TimberLedger              Ledger;
    std::vector<DeckLevel>    Decks   {};
    std::vector<PortOpening>  Ports   {};
    std::vector<HatchOpening> Hatches {};
    const DeckLevel*          Weather = nullptr;
    int    StationBins = 10, GirthBins = 3;                // [count]
    double Bore = 0.0, SillRise = 0.0, HeadRise = 0.0;     // [m] - Gun axis, port sill and port head above a deck

private:
    void ArrangePorts();
    void ArrangeHatches();
};

void ConstructHull(ConstructionPlan& Plan);

// Joinery shared with the stern and outfit builders
void ConstructGlazing(TimberLedger& Ledger, const Axis3& C, const Axis3& X, const Axis3& Z, double a, double b, int Columns, int Rows, bool Arched = false);
void ConstructBalustrade(ConstructionPlan& Plan, const PathList& Path, double Height, double Pitch, const Axis3& Tint, double Order = 0.67);

} // namespace Frontier::GeometrySpace::Nautical
