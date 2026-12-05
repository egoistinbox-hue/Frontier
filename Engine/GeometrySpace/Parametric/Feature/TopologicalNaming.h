/*====================================================================================================================================
                                                      TOPOLOGICALNAMING.H
====================================================================================================================================*/
// 🧩 Persistent names from operation histories (research § L 🥇) and reference resolution: exact → source → geometric

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                    INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Parametric/Blend/EdgeBlend.h"
#include "Engine/GeometrySpace/Parametric/Boolean/GeneralFuse.h"
#include "Engine/GeometrySpace/Parametric/Feature/ProfileSweep.h"
#include "Engine/GeometrySpace/Parametric/Local/FaceOperations.h"

#include <cstdint>
#include <map>
#include <memory>
#include <utility>
#include <string>
#include <vector>

namespace Frontier::GeometrySpace::Parametric
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    STRUCTS
//------------------------------------------------------------------------------------------------------------------------

// 💡 Names are keyed by record slot. Faces are named from the history of the operation that made them; edges and
//    vertices are named from their incident faces (realthunder's lower-element rule), so they follow automatically:
//      face   ·  Extrude#2.Side(Line3) · Extrude#2.Cap(End) · Extrude#4.Side(Circle1)/1 (split piece) · Blend#5.Strip(…)
//      edge   ·  Edge(A|B)            (sorted face names; A|∅ laminar, A|A seam; #k when one face pair has several)
//      vertex ·  Vertex(A|B|C)        (sorted incident face set; #k when repeated)
// 📝 Copy-on-write ordered map for persistent naming: replay checkpoints carry every body's BodyNaming (three maps of
//    slot → persistent name) in both Bodies and step reports. Sharing the backing map until a write makes copying a
//    RegeneratedBody / ReplayCheckpoint O(1) per naming table instead of reallocating tens of thousands of map nodes.
template <typename Key, typename Value, typename Compare = std::less<Key>>
class CowMap
{
public:
    using Map               = std::map<Key, Value, Compare>;
    using key_type          = Key;
    using mapped_type       = Value;
    using value_type        = typename Map::value_type;
    using size_type         = typename Map::size_type;
    using iterator          = typename Map::iterator;
    using const_iterator    = typename Map::const_iterator;

    CowMap() = default;
    CowMap(std::initializer_list<value_type> Init) : Data(std::make_shared<Map>(Init)) {}

    [[nodiscard]] bool      empty() const noexcept { return !Data || Data->empty(); }
    [[nodiscard]] size_type size() const noexcept  { return Data ? Data->size() : 0u; }

    [[nodiscard]] const_iterator begin() const noexcept  { return Read().begin(); }
    [[nodiscard]] const_iterator end() const noexcept    { return Read().end(); }
    [[nodiscard]] const_iterator cbegin() const noexcept { return Read().begin(); }
    [[nodiscard]] const_iterator cend() const noexcept   { return Read().end(); }
    iterator begin() { return Write().begin(); }
    iterator end()   { return Write().end(); }

    [[nodiscard]] const_iterator find(const Key& K) const { return Read().find(K); }
    iterator find(const Key& K) { return Write().find(K); }
    [[nodiscard]] size_type count(const Key& K) const     { return Read().count(K); }
    [[nodiscard]] bool      contains(const Key& K) const  { return Read().contains(K); }

    [[nodiscard]] const Value& at(const Key& K) const { return Read().at(K); }
    Value& at(const Key& K) { return Write().at(K); }
    Value& operator[](const Key& K) { return Write()[K]; }
    Value& operator[](Key&& K) { return Write()[std::move(K)]; }

    template <typename... Args>
    std::pair<iterator, bool> emplace(Args&&... Params) { return Write().emplace(std::forward<Args>(Params)...); }
    template <typename M>
    std::pair<iterator, bool> insert_or_assign(const Key& K, M&& Obj) { return Write().insert_or_assign(K, std::forward<M>(Obj)); }
    size_type erase(const Key& K) { return Write().erase(K); }
    iterator  erase(const_iterator Pos)
    {
        if (!Data || Pos == Data->end()) { Map& M = Write(); return M.end(); }
        const Key K = Pos->first;
        Map& M = Write();
        return M.erase(M.find(K));
    }
    void clear() noexcept { Data.reset(); }
    void swap(CowMap& Other) noexcept { Data.swap(Other.Data); }

    // Implicit views keep existing helpers taking (const) std::map& source-compatible; mutable view detaches first.
    operator const Map&() const noexcept { return Read(); }
    operator Map&() { return Write(); }

    [[nodiscard]] bool operator==(const CowMap& Other) const
    {
        if (Data == Other.Data) return true;
        return Read() == Other.Read();
    }

private:
    [[nodiscard]] const Map& Read() const noexcept
    {
        static const Map Empty {};
        return Data ? *Data : Empty;
    }
    [[nodiscard]] Map& Write()
    {
        if (!Data) Data = std::make_shared<Map>();
        else if (!Data.unique()) Data = std::make_shared<Map>(*Data);
        return *Data;
    }

    std::shared_ptr<Map> Data = {};
};

struct BodyNaming
{
    CowMap<uint32_t, std::string> Faces    = {};                                             // [-] - Face slot → name
    CowMap<uint32_t, std::string> Edges    = {};                                             // [-] - Edge slot → name
    CowMap<uint32_t, std::string> Vertices = {};                                             // [-] - Vertex slot → name
};

enum class ReferenceCategory : uint8_t
{
    Face   = 0,                                                                              // A face of the current body
    Edge   = 1,                                                                              // An edge
    Vertex = 2,                                                                              // A vertex
};

// 📝 What a reference looked like when it was authored, for geometric rebinding when its name no longer resolves.
struct ReferenceSignature
{
    bool        CapturedCondition = false;                                                   // [-]   - Filled at authoring
    Vector3     Position          = {};                                                      // [len] - Boundary centre / midpoint / point
    Vector3     Direction         = {};                                                      // [-]   - Edge tangent at the midpoint (faces: unused)
    std::string Category          = {};                                                      // [-]   - Surface / curve category label
    double      Size              = 0.0;                                                     // [len] - Boundary length / edge length
};

struct ConnectivityReference
{
    ReferenceCategory      Kind      = ReferenceCategory::Edge;                                      // [-] - What it names
    std::string        Name      = {};                                                       // [-] - Persistent name
    ReferenceSignature Signature = {};                                                       // [-] - Authoring-time geometry
};

enum class ResolutionMethod : uint8_t
{
    Exact     = 0,                                                                           // Name found as is
    Source    = 1,                                                                           // Unique subject with the same sources (split / renumbered)
    Geometric = 2,                                                                           // Signature rebinding with a ratio test
    Refused   = 3,                                                                           // Missing or ambiguous: nothing chosen
};

struct ResolvedReference
{
    ResolutionMethod         Method     = ResolutionMethod::Refused;                         // [-] - How it resolved
    uint32_t                 Slot       = UINT32_MAX;                                        // [-] - Record slot when resolved
    std::string              Matched    = {};                                                // [-] - Name of the subject chosen
    std::string              Refusal    = {};                                                // [-] - Why not, when refused
    std::vector<std::string> Candidates = {};                                                // [-] - Ambiguous candidates (refusals)
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Face names of a swept body: Prefix + "." + role ("Extrude#2.Side(Line3)"); edges and vertices completed.
[[nodiscard]] BodyNaming NameSweptBody(const ModelPartition& Partition, const SweepOutcome& Sweep, const std::string& Prefix);

// Boolean result: every face keeps its source face's name; pieces of one split source get /1, /2, … ordered by a stable
// geometric key (boundary centre, lexicographic at 10⁻⁶·L).
[[nodiscard]] BodyNaming NameBooleanBody(const ModelPartition& Partition, BodyToken Body, const BooleanOutcome& Boolean, const BodyNaming& First, const BodyNaming& Second);

// Blend result: Modified keeps its name; Prefix.Strip(edge name) and Prefix.Corner(vertex name) for new faces.
[[nodiscard]] BodyNaming NameBlendedBody(const ModelPartition& Partition, BodyToken Body, const BlendOutcome& Blend, const BodyNaming& Source, const std::string& Prefix);

// Face-operation result: Unchanged / Trimmed / Replaced keep their name; Generated → Prefix.Generated(edge or face name).
[[nodiscard]] BodyNaming NameChangedBody(const ModelPartition& Partition, BodyToken Body, const FaceOperationOutcome& Change, const BodyNaming& Source, const std::string& Prefix);

// Assembled panels (vehicle plan V7): Faces[k] takes FaceNames[k] ("Loft#4.Side(Surface)", "Mirror#5.Image(…)",
// "Close#6.Cap(0)"); duplicates get /1, /2, …; edges and vertices completed.
[[nodiscard]] BodyNaming NamePanelBody(const ModelPartition& Partition, BodyToken Body, const std::vector<FaceToken>& Faces, const std::vector<std::string>& FaceNames);

// Recomputes edge and vertex names of Body from its face names (called by every Name… function).
void CompleteNaming(const ModelPartition& Partition, BodyToken Body, BodyNaming& Naming);

// Signature of a named subject as it is now (authoring capture).
[[nodiscard]] ReferenceSignature CaptureSignature(const ModelPartition& Partition, ReferenceCategory Kind, uint32_t Slot);

// 💡 Resolution order (plan § 4): ① exact name; ② the unique subject whose name equals the reference with split /k and
//    #k ordinals removed (same sources); ③ geometric rebind among the same-source candidates (else every subject of the
//    same category and comparable size): nearest signature position, accepted only if it is within the reference size
//    and the runner-up is ≥ 2× farther; ④ otherwise refused with the candidates listed — never a silent best guess.
[[nodiscard]] ResolvedReference ResolveReference(const ModelPartition& Partition, BodyToken Body, const BodyNaming& Naming, const ConnectivityReference& Reference);

// Name with split (/k) and ordinal (#k) disambiguators removed, recursively inside Edge(…|…) / Vertex(…).
[[nodiscard]] std::string StripDisambiguators(const std::string& Name);

[[nodiscard]] const char* ResolutionMethodLabel(ResolutionMethod Method) noexcept;

} // namespace Frontier::GeometrySpace::Parametric
