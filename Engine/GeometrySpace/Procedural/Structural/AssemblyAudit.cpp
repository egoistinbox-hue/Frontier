/*============================================================================================================================================
                                                             ASSEMBLYAUDIT.CPP
============================================================================================================================================*/
// 🧩 Penetration sweep, ground-path search, resistive load-flow solve, Euler and bending checks, support-outline stability

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/AssemblyAudit.h"

#include <numeric>

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr float Gravity          = 9.81f;   // [m/s²]
constexpr float YoungTimber      = 6.0e9f;  // [Pa]  - Derated for wet, reclaimed softwood
constexpr float CrushTimber      = 6.0e6f;  // [Pa]  - Allowable compression along the grain
constexpr float BendTimber       = 9.0e6f;  // [Pa]  - Allowable bending
constexpr float CrushMasonry     = 0.6e6f;  // [Pa]  - Allowable for dry-stacked or weak-mortar units
constexpr float BucklingReserve  = 2.5f;    // [-]   - Reserve on the Euler load

// 📝 Load spreads through the joints like current through resistors: stiff bearing takes most of it, sheet laps almost none
[[nodiscard]] float ResolveConductance(const JointEntry& Joint, const ComponentEntry& First, const ComponentEntry& Second) noexcept
{
    const auto Stiffness = [](const ComponentEntry& Entry)
    {
        switch (Entry.Duty)
        {
            case LoadDuty::Masonry: return 3.0f;
            case LoadDuty::Upright: return 6.0f;
            case LoadDuty::Span:    return 1.2f;
            case LoadDuty::Ballast: return 0.5f;
            case LoadDuty::Fitting: return 0.06f;
            default:                return 0.05f;
        }
    };
    const float Pair = 2.0f / (1.0f / Stiffness(First) + 1.0f / Stiffness(Second));
    switch (Joint.Category)
    {
        case JointCategory::MortarBed:
        case JointCategory::DryBearing:  return Pair;
        case JointCategory::Nailed:
        case JointCategory::Lashed:      return Pair * 0.8f;
        case JointCategory::RoofingNail: return Pair * 0.6f;
        case JointCategory::GravityRest: return Pair;
        default:                         return Pair * 0.05f;
    }
}

// Evaluate the signed distance from a point to the edges of the convex outline of ground contacts; positive inside.
[[nodiscard]] float EvaluateOutlineMargin(std::vector<Mathematics::Axis2D> Contacts, float X, float Y)
{
    std::sort(Contacts.begin(), Contacts.end(), [](const auto& A, const auto& B) { return A.X != B.X ? A.X < B.X : A.Y < B.Y; });
    std::vector<Mathematics::Axis2D> Outline {};
    const auto Turn = [](const Mathematics::Axis2D& O, const Mathematics::Axis2D& A, const Mathematics::Axis2D& B)
    {
        return (A.X - O.X) * (B.Y - O.Y) - (A.Y - O.Y) * (B.X - O.X);
    };
    for (int Side = 0; Side < 2; ++Side)
    {
        const size_t Floor = Outline.size();
        for (const Mathematics::Axis2D& Contact : Contacts)
        {
            while (Outline.size() >= Floor + 2u && Turn(Outline[Outline.size() - 2u], Outline.back(), Contact) <= 0.0f) Outline.pop_back();
            Outline.push_back(Contact);
        }
        if (!Outline.empty()) Outline.pop_back();
        std::reverse(Contacts.begin(), Contacts.end());
    }
    if (Outline.size() < 3u) return -1.0f;
    float Margin = 1.0e9f;
    for (size_t Index = 0u; Index < Outline.size(); ++Index)
    {
        const Mathematics::Axis2D& A = Outline[Index];
        const Mathematics::Axis2D& B = Outline[(Index + 1u) % Outline.size()];
        const float Length = std::max(1.0e-5f, std::hypot(B.X - A.X, B.Y - A.Y));
        Margin             = std::min(Margin, Turn(A, B, { X, Y }) / Length);
    }
    return Margin;
}

void MeasurePenetration(const BuildingAssembly& Assembly, AssemblyReport& Report)
{
    const size_t               Count = Assembly.Components.size();
    std::vector<OrientedBlock> Pitched(Count);
    std::vector<uint32_t>      Order(Count);
    std::vector<float>         Low(Count), High(Count);
    std::iota(Order.begin(), Order.end(), 0u);
    for (size_t Index = 0u; Index < Count; ++Index)
    {
        const ComponentEntry& Entry = Assembly.Components[Index];
        Pitched[Index]              = Assembly.BendBlock(Entry.Envelope, Entry.Volume, false);
        const float Reach           = Entry.Envelope.ReachAlong({ 1, 0, 0 }) + 0.03f;
        Low[Index]                  = Entry.Envelope.Centre.X - Reach;
        High[Index]                 = Entry.Envelope.Centre.X + Reach;
    }
    std::sort(Order.begin(), Order.end(), [&](uint32_t A, uint32_t B) { return Low[A] != Low[B] ? Low[A] < Low[B] : A < B; });
    for (size_t Rank = 0u; Rank < Count; ++Rank)
    {
        const uint32_t        First = Order[Rank];
        const ComponentEntry& Left  = Assembly.Components[First];
        if (Left.Duty == LoadDuty::Sheet || Left.Category == StockCategory::Cord) continue;
        for (size_t Later = Rank + 1u; Later < Count && Low[Order[Later]] <= High[First]; ++Later)
        {
            const uint32_t        Second = Order[Later];
            const ComponentEntry& Right  = Assembly.Components[Second];
            if (Right.Duty == LoadDuty::Sheet || Right.Category == StockCategory::Cord) continue;
            const Axis3D Offset = Left.Envelope.Centre - Right.Envelope.Centre;
            if (std::fabs(Offset.Y) > Left.Envelope.ReachAlong({ 0, 1, 0 }) + Right.Envelope.ReachAlong({ 0, 1, 0 }) + 0.03f) continue;

            // 💡 Within one volume the bending field is one-to-one, so straight-built envelopes give the exact answer.
            //    Parts of different volumes are compared after pitching because each volume lifts by its own field.
            const bool  SharedCondition = Left.Volume == Right.Volume;
            const float Overlap         = SharedCondition ? -EvaluateSeparation(Left.Envelope, Right.Envelope) : -EvaluateSeparation(Pitched[First], Pitched[Second]);
            ++Report.PairsMeasured;
            if (Overlap <= 0.0f) continue;
            Report.DeepestOverlap = std::max(Report.DeepestOverlap, Overlap);
            if (Overlap > (SharedCondition ? InterferenceLimit : CrossVolumeLimit))
            {
                ++Report.PenetrationCount;
                Report.Findings.push_back({ "Penetration", static_cast<int32_t>(First), static_cast<int32_t>(Second), Overlap });
            }
        }
    }
}

struct ContactLink
{
    uint32_t Component   = 0u;   // [idx] - Component at the far side
    uint32_t Joint       = 0u;   // [idx]
    float    Conductance = 0.0f; // [-]
};

// Solve ( L + G ) p = w by Jacobi-preconditioned conjugate gradients; p is a load potential with the ground at zero.
[[nodiscard]] std::vector<float> SolveLoadPotential(const std::vector<std::vector<ContactLink>>& Links, const std::vector<float>& Ground, const std::vector<float>& Weight)
{
    const size_t        Count = Links.size();
    std::vector<double> P(Count, 0.0), R(Weight.begin(), Weight.end()), Z(Count), D(Count), Q(Count), Diagonal(Count);
    for (size_t Index = 0u; Index < Count; ++Index)
    {
        Diagonal[Index] = static_cast<double>(Ground[Index]) + 1.0e-9;
        for (const ContactLink& Link : Links[Index]) Diagonal[Index] += static_cast<double>(Link.Conductance);
        Z[Index] = R[Index] / Diagonal[Index];
        D[Index] = Z[Index];
    }
    double Residual = std::inner_product(R.begin(), R.end(), Z.begin(), 0.0);
    const double Target = Residual * 1.0e-10;
    for (int Iteration = 0; Iteration < 900 && Residual > Target; ++Iteration)
    {
        for (size_t Index = 0u; Index < Count; ++Index)
        {
            Q[Index] = Diagonal[Index] * D[Index];
            for (const ContactLink& Link : Links[Index]) Q[Index] -= static_cast<double>(Link.Conductance) * D[Link.Component];
        }
        const double Curvature = std::inner_product(D.begin(), D.end(), Q.begin(), 0.0);
        if (Curvature <= 0.0) break;
        const double α = Residual / Curvature;
        for (size_t Index = 0u; Index < Count; ++Index)
        {
            P[Index] += α * D[Index];
            R[Index] -= α * Q[Index];
            Z[Index]  = R[Index] / Diagonal[Index];
        }
        const double Next = std::inner_product(R.begin(), R.end(), Z.begin(), 0.0);
        const double β    = Next / Residual;
        Residual          = Next;
        for (size_t Index = 0u; Index < Count; ++Index) D[Index] = Z[Index] + β * D[Index];
    }
    return { P.begin(), P.end() };
}

// Compare the carried load against buckling, crushing or bending capacity.
[[nodiscard]] float EvaluateUtilisation(const BuildingAssembly& Assembly, uint32_t Index, const std::vector<ContactLink>& Links)
{
    const ComponentEntry& Entry = Assembly.Components[Index];
    const OrientedBlock&  Block = Entry.Envelope;
    const float           Force = Entry.CarriedKg * Gravity;
    if (Entry.Duty == LoadDuty::Masonry)
    {
        const float Bearing = 4.0f * Block.Half[0] * Block.Half[1];
        return Force / (Bearing * CrushMasonry * (Entry.Category == StockCategory::ConcreteBlock ? 0.80f : 1.0f));
    }
    if (Entry.Duty != LoadDuty::Upright && Entry.Duty != LoadDuty::Span) return 0.0f;

    // Contact stations along the member bound the longest unrestrained or unsupported length
    const Axis3D       Along = Block.Axes[0];
    std::vector<float> Stations {};
    for (const ContactLink& Link : Links)
    {
        const ComponentEntry& Other = Assembly.Components[Link.Component];
        if (Other.Duty == LoadDuty::Cladding || Other.Duty == LoadDuty::Fitting || Other.Duty == LoadDuty::Ballast) continue;
        const float Height = EvaluateDot(Assembly.Joints[Link.Joint].Location - Block.Centre, Along);
        const bool  Below  = Assembly.Joints[Link.Joint].Location.Z < Block.Centre.Z + 0.01f;
        if (Entry.Duty == LoadDuty::Span && !Below) continue;
        Stations.push_back(std::clamp(Height, -Block.Half[0], Block.Half[0]));
    }
    if (Entry.Duty == LoadDuty::Upright)
    {
        Stations.push_back(-Block.Half[0]);
        Stations.push_back(Block.Half[0]);
    }
    std::sort(Stations.begin(), Stations.end());
    const float B = Block.Half[1] * 2.0f;
    const float D = Block.Half[2] * 2.0f;
    if (Entry.Duty == LoadDuty::Upright)
    {
        float Free = 0.15f;
        for (size_t Step = 1u; Step < Stations.size(); ++Step) Free = std::max(Free, Stations[Step] - Stations[Step - 1u]);
        const bool  Round   = Entry.RoundAxis == 0;
        const float Least   = std::min(B, D);
        const float Inertia = Round ? π * std::pow(Least * 0.5f, 4.0f) * 0.25f : std::max(B, D) * Least * Least * Least / 12.0f;
        const float Area    = Round ? π * Least * Least * 0.25f : B * D;
        const float Euler   = π * π * YoungTimber * Inertia / (Free * Free) / BucklingReserve;
        return Force / std::min(Euler, Area * CrushTimber);
    }
    if (std::fabs(Along.Z) > 0.5f) return 0.0f; // Braces and vertical boards are not bent by gravity
    float Span = 0.0f;
    if (Stations.empty()) return 0.0f;
    for (size_t Step = 1u; Step < Stations.size(); ++Step) Span = std::max(Span, Stations[Step] - Stations[Step - 1u]);
    const float Overhang = std::max(Stations.front() + Block.Half[0], Block.Half[0] - Stations.back());
    const float Line     = Force / std::max(0.2f, Block.Half[0] * 2.0f);
    const float Moment   = std::max(Line * Span * Span / 8.0f, Line * Overhang * Overhang * 0.5f);
    const float Depth    = std::fabs(Block.Axes[2].Z) > 0.5f ? D : B;
    const float Width    = std::fabs(Block.Axes[2].Z) > 0.5f ? B : D;
    const float Section  = Entry.RoundAxis == 0 ? π * std::pow(Depth * 0.5f, 3.0f) * 0.25f : Width * Depth * Depth / 6.0f;
    return Moment / (Section * BendTimber);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

AssemblyReport AuditAssembly(BuildingAssembly& Assembly)
{
    AssemblyReport Report {};
    const size_t   Count = Assembly.Components.size();
    MeasurePenetration(Assembly, Report);

    std::vector<std::vector<ContactLink>> Links(Count);
    std::vector<float>                    Ground(Count, 0.0f), Weight(Count, 0.0f);
    for (uint32_t Index = 0u; Index < Assembly.Joints.size(); ++Index)
    {
        const JointEntry& Joint       = Assembly.Joints[Index];
        const float       Conductance = ResolveConductance(Joint, Assembly.Components[Joint.First], Assembly.Components[Joint.Second]);
        Links[Joint.First].push_back({ Joint.Second, Index, Conductance });
        Links[Joint.Second].push_back({ Joint.First, Index, Conductance });
    }

    // ① Breadth-first search outward from everything that stands on or in the ground
    std::vector<uint32_t> Frontline {};
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        ComponentEntry& Entry    = Assembly.Components[Index];
        Entry.SupportedCondition = false;
        Entry.SupportComponent   = -1;
        Entry.PathDepth          = 0u;
        if (Entry.Duty == LoadDuty::Sheet) continue;
        const float Underside = Entry.Envelope.Centre.Z - Entry.Envelope.ReachAlong({ 0, 0, 1 });
        Entry.GroundCondition = Underside <= ContactTolerance;
        if (Entry.GroundCondition)
        {
            Entry.SupportedCondition = true;
            Ground[Index]            = Entry.Duty == LoadDuty::Cladding || Entry.Duty == LoadDuty::Fitting ? 0.05f : 40.0f;
            Frontline.push_back(Index);
        }
    }
    for (size_t Cursor = 0u; Cursor < Frontline.size(); ++Cursor)
    {
        const uint32_t Index = Frontline[Cursor];
        for (const ContactLink& Link : Links[Index])
        {
            ComponentEntry& Reached = Assembly.Components[Link.Component];
            if (Reached.SupportedCondition) continue;
            // Unfastened weights only count as supported when the contact lies underneath them
            if (Reached.Duty == LoadDuty::Ballast && Assembly.Joints[Link.Joint].Location.Z > Reached.Envelope.Centre.Z) continue;
            if (Assembly.Components[Index].Duty == LoadDuty::Ballast && Reached.Duty != LoadDuty::Ballast) continue;
            Reached.SupportedCondition = true;
            Reached.SupportComponent   = static_cast<int32_t>(Index);
            Reached.PathDepth          = Assembly.Components[Index].PathDepth + 1u;
            Frontline.push_back(Link.Component);
        }
    }

    // ② Sheets inherit support from whichever secured component holds them
    for (const LooseSheetEntry& Sheet : Assembly.Sheets)
    {
        ComponentEntry& Entry   = Assembly.Components[Sheet.Component];
        uint32_t        Secured = 0u;
        for (const SheetAnchor& Anchor : Sheet.Anchors)
        {
            if (Anchor.Component < 0 || !Assembly.Components[static_cast<size_t>(Anchor.Component)].SupportedCondition) continue;
            ++Secured;
            Entry.SupportComponent = Anchor.Component;
        }
        for (const GuyCord& Cord : Sheet.Cords)
        {
            if (Cord.Component < 0 || !Assembly.Components[static_cast<size_t>(Cord.Component)].SupportedCondition) continue;
            ++Secured;
            if (Entry.SupportComponent < 0) Entry.SupportComponent = Cord.Component;
        }
        Entry.SupportedCondition = Secured > 0u;
        if (Entry.SupportComponent >= 0)
        {
            Entry.PathDepth                                             = Assembly.Components[static_cast<size_t>(Entry.SupportComponent)].PathDepth + 1u;
            Weight[static_cast<size_t>(Entry.SupportComponent)]        += Entry.MassKg;
        }
        if (Secured < 2u)
        {
            ++Report.UnsecuredSheetCount;
            Report.Findings.push_back({ "Unsecured sheet", static_cast<int32_t>(Sheet.Component), -1, static_cast<float>(Secured) });
        }
    }

    double SumX = 0.0, SumY = 0.0;
    std::vector<Mathematics::Axis2D> Contacts {};
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        const ComponentEntry& Entry = Assembly.Components[Index];
        if (Entry.Duty != LoadDuty::Sheet) Weight[Index] += Entry.MassKg + Entry.ImposedKg;
        Report.TotalMassKg += Entry.MassKg;
        Report.TotalLoadKg += Entry.MassKg + Entry.ImposedKg;
        SumX               += static_cast<double>(Entry.Envelope.Centre.X * Entry.MassKg);
        SumY               += static_cast<double>(Entry.Envelope.Centre.Y * Entry.MassKg);
        if (Entry.GroundCondition && (Entry.Duty == LoadDuty::Upright || Entry.Duty == LoadDuty::Masonry || Entry.Duty == LoadDuty::Span))
        {
            const float ReachX = Entry.Envelope.ReachAlong({ 1, 0, 0 });
            const float ReachY = Entry.Envelope.ReachAlong({ 0, 1, 0 });
            for (const float SX : { -1.0f, 1.0f })
            {
                for (const float SY : { -1.0f, 1.0f }) Contacts.push_back({ Entry.Envelope.Centre.X + SX * ReachX, Entry.Envelope.Centre.Y + SY * ReachY });
            }
        }
        if (!Entry.SupportedCondition)
        {
            const bool BallastCondition = Entry.Duty == LoadDuty::Ballast;
            ++(BallastCondition ? Report.LooseBallastCount : Report.FloatingCount);
            Report.Findings.push_back({ BallastCondition ? "Weight without bearing" : "Floating component", static_cast<int32_t>(Index), -1, 0.0f });
        }
    }

    // ③ Load flow: potential differences across joints give the load each joint and component carries
    const std::vector<float> Potential = SolveLoadPotential(Links, Ground, Weight);
    std::vector<float>       Inflow(Count, 0.0f);
    for (JointEntry& Joint : Assembly.Joints)
    {
        const float Conductance = ResolveConductance(Joint, Assembly.Components[Joint.First], Assembly.Components[Joint.Second]);
        const float Flow        = Conductance * (Potential[Joint.First] - Potential[Joint.Second]);
        Joint.CarriedKg         = std::fabs(Flow);
        Inflow[Flow > 0.0f ? Joint.Second : Joint.First] += std::fabs(Flow);
    }
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        ComponentEntry& Entry   = Assembly.Components[Index];
        Entry.CarriedKg         = Inflow[Index] + Weight[Index];
        Report.GroundReactionKg += Potential[Index] * Ground[Index];
        Entry.Utilisation       = EvaluateUtilisation(Assembly, Index, Links[Index]);
        Report.LargestUtilisation = std::max(Report.LargestUtilisation, Entry.Utilisation);
        if (Entry.Utilisation > 1.0f)
        {
            ++Report.OverloadedCount;
            Report.Findings.push_back({ "Overloaded member", static_cast<int32_t>(Index), -1, Entry.Utilisation });
        }
    }

    const float Mass        = std::max(1.0f, Report.TotalMassKg);
    Report.StabilityMargin  = EvaluateOutlineMargin(Contacts, static_cast<float>(SumX) / Mass, static_cast<float>(SumY) / Mass);
    Report.SmallestJacobian = Assembly.EvaluateSmallestJacobian();
    return Report;
}

} // namespace Frontier::GeometrySpace::Structural
