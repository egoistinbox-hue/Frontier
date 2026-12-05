/*====================================================================================================================================
                                                         RECORDSTORE.H
====================================================================================================================================*/
// 🧩 Paged copy-on-write slot store with generation-checked tokens (TokenIssuer / TokenAuthentication) and a vacancy table

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                    INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include <array>
#include <cstdint>
#include <functional>
#include <memory>
#include <vector>

namespace Frontier::GeometrySpace::Parametric
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    TOKENS
//------------------------------------------------------------------------------------------------------------------------

// 💡 A token is (slot, generation). Reclaiming a slot advances its generation, so a token held across a deletion is
//    detected as stale instead of silently aliasing the slot's next occupant — the failure mode of bare indices
//    (gap G7: a subtract renumbered 8 of 12 edges).
template <typename Tag>
struct RecordToken
{
    uint32_t Slot       = UINT32_MAX;                                                        // [idx] - Slot in the store
    uint32_t Generation = 0;                                                                 // [-]   - Occupancy generation

    [[nodiscard]] constexpr bool PresentCondition() const noexcept { return Slot != UINT32_MAX; }
    constexpr bool operator==(const RecordToken&) const noexcept = default;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    STORE
//------------------------------------------------------------------------------------------------------------------------

// 📝 Copy-on-write paged slots: replay checkpoints copy a ModelPartition on save and restore every step. Sharing the block
//    pointer table (and each 128-slot block) makes those copies O(blocks) pointer copies instead of deep-copying every
//    fin's SP-curve, face loop list and NURBS pole array in the whole assembly; a write detaches the table once per step
//    and clones only the block it touches. Tokens (slot, generation) and Profile& stability are unchanged: blocks never
//    move once allocated, so a reference into one block survives appends and edits to any other block.
template <typename Tag, typename Profile>
class SlotRegister
{
public:
    using Token = RecordToken<Tag>;

    // TokenIssuer: place a profile in a vacant slot (or append) and issue its token.
    Token Issue(Profile Payload)
    {
        State& S = WriteState();
        if (!S.VacancyTable.empty())
        {
            const uint32_t Slot = S.VacancyTable.back();                                     // [idx] - Recycled slot
            S.VacancyTable.pop_back();
            SlotEntry& Entry       = MutableEntry(S, Slot);
            Entry.Payload          = std::move(Payload);
            Entry.OccupiedState    = true;
            return { Slot, Entry.Generation };
        }
        const uint32_t Slot = S.Size++;
        const size_t    Page = static_cast<size_t>(Slot) >> PageShift;
        if (Page >= S.Blocks.size())
        {
            S.Blocks.push_back(std::make_shared<Block>());
        }
        else if (!S.Blocks[Page].unique())
        {
            S.Blocks[Page] = std::make_shared<Block>(*S.Blocks[Page]);
        }
        SlotEntry& Entry    = S.Blocks[Page]->Entries[Slot & PageMask];
        Entry.Payload       = std::move(Payload);
        Entry.Generation    = 0u;
        Entry.OccupiedState = true;
        return { Slot, 0u };
    }

    // TokenAuthentication: the token names a live occupant of the generation it was issued for.
    [[nodiscard]] bool Authenticate(Token Candidate) const noexcept
    {
        const State& S = ReadState();
        if (Candidate.Slot >= S.Size) return false;
        const SlotEntry& Entry = S.Blocks[Candidate.Slot >> PageShift]->Entries[Candidate.Slot & PageMask];
        return Entry.OccupiedState && Entry.Generation == Candidate.Generation;
    }

    // ⚠️ Callers must authenticate first when the token's provenance is external; internal links are audited instead.
    [[nodiscard]] Profile& Resolve(Token Target)
    {
        State& S = WriteState();
        return MutableEntry(S, Target.Slot).Payload;
    }
    [[nodiscard]] const Profile& Resolve(Token Target) const noexcept
    {
        const State& S = ReadState();
        return S.Blocks[Target.Slot >> PageShift]->Entries[Target.Slot & PageMask].Payload;
    }

    // GarbageReclamation of one slot: advance the generation and record the vacancy.
    void Reclaim(Token Target)
    {
        if (!Authenticate(Target)) return;
        State& S               = WriteState();
        SlotEntry& Entry       = MutableEntry(S, Target.Slot);
        Entry.OccupiedState    = false;
        Entry.Generation      += 1;
        Entry.Payload          = Profile{};
        S.VacancyTable.push_back(Target.Slot);
    }

    // Enumerate live tokens in slot order (deterministic).
    void Enumerate(const std::function<void(Token)>& Visitor) const
    {
        const State& S = ReadState();
        for (uint32_t Slot = 0; Slot < S.Size; ++Slot)
        {
            const SlotEntry& Entry = S.Blocks[Slot >> PageShift]->Entries[Slot & PageMask];
            if (Entry.OccupiedState) Visitor({ Slot, Entry.Generation });
        }
    }

    // Token of the current occupant of a slot (persistent names are keyed by slot; the generation is re-attached here).
    [[nodiscard]] Token TokenAt(uint32_t Slot) const noexcept
    {
        const State& S = ReadState();
        return { Slot, Slot < S.Size ? S.Blocks[Slot >> PageShift]->Entries[Slot & PageMask].Generation : 0u };
    }

    [[nodiscard]] size_t OccupiedCount() const noexcept
    {
        const State& S = ReadState();
        return static_cast<size_t>(S.Size) - S.VacancyTable.size();
    }

private:
    static constexpr uint32_t PageShift = 7u;                                                // 128 slots per shared block
    static constexpr size_t   PageSize  = size_t{ 1u } << PageShift;
    static constexpr uint32_t PageMask  = static_cast<uint32_t>(PageSize - 1u);

    struct SlotEntry
    {
        Profile  Payload       = {};                                                         // [-] - Occupant profile
        uint32_t Generation    = 0;                                                          // [-] - Occupancy generation
        bool     OccupiedState = false;                                                      // [-] - Slot holds a live occupant
    };

    struct Block
    {
        std::array<SlotEntry, PageSize> Entries = {};
    };

    struct State
    {
        std::vector<std::shared_ptr<Block>> Blocks       = {};                               // [-] - Paged slots
        uint32_t                            Size         = 0u;                               // [idx] - Dense slot count
        std::vector<uint32_t>               VacancyTable = {};                               // [idx] - Reclaimed slots
    };

    [[nodiscard]] const State& ReadState() const noexcept
    {
        static const State Empty {};
        return Data ? *Data : Empty;
    }

    [[nodiscard]] State& WriteState()
    {
        if (!Data) Data = std::make_shared<State>();
        else if (!Data.unique()) Data = std::make_shared<State>(*Data);
        return *Data;
    }

    [[nodiscard]] SlotEntry& MutableEntry(State& S, uint32_t Slot)
    {
        std::shared_ptr<Block>& Page = S.Blocks[Slot >> PageShift];
        if (!Page.unique()) Page = std::make_shared<Block>(*Page);
        return Page->Entries[Slot & PageMask];
    }

    std::shared_ptr<State> Data = {};                                                        // [-] - Shared until written
};

} // namespace Frontier::GeometrySpace::Parametric
