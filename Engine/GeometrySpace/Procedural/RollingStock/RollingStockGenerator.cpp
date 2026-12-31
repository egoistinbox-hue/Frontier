/*============================================================================================================================================
                                                        ROLLINGSTOCKGENERATOR.CPP
============================================================================================================================================*/
// 🧩 Typed engine surface over the translated core: builds requests, copies the returned buffers out, and writes preview dumps

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/RollingStock/RollingStockGenerator.h"

#include <cstdio>
#include <fstream>

namespace Frontier::GeometrySpace::RollingStock
{

namespace Script
{
const Value& RollingStockExports();
}

using Script::Kind;
using Script::Value;

//------------------------------------------------------------------------------------------------------------------------
//                                                     PRIVATE FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] Value Field(const Value& Holder, const char* Name) { return Script::Get(Holder, Script::Intern(Name)); }
[[nodiscard]] double Number(const Value& Holder, const char* Name) { return Script::ToNum(Field(Holder, Name)); }
[[nodiscard]] std::string Text(const Value& Holder, const char* Name)
{
    const Value Found = Field(Holder, Name);
    return Found.K == Kind::String ? Script::AsString(Found)->S : std::string();
}

template <typename Element>
[[nodiscard]] std::vector<Element> CopyTyped(const Value& Buffer)
{
    std::vector<Element> Out;
    if (Buffer.K != Kind::Typed) return Out;
    const Script::TypedHeap* Held = Script::AsTyped(Buffer);
    if (Script::ElementBytes(Held->T) != sizeof(Element)) throw Script::ScriptError("Typed buffer element size differs from the engine layout");
    Out.resize(Held->Len);
    if (Held->Len) std::memcpy(Out.data(), Held->B->data() + Held->Off, Held->Len * sizeof(Element));
    return Out;
}

[[nodiscard]] SurfaceBuffers ReadSurface(const Value& Surface)
{
    SurfaceBuffers Out;
    if (Surface.K != Kind::Object) return Out;
    Out.Position  = CopyTyped<float>(Field(Surface, "Position"));
    Out.Normal    = CopyTyped<int16_t>(Field(Surface, "Normal"));
    Out.Rest      = CopyTyped<float>(Field(Surface, "Rest"));
    Out.Tint      = CopyTyped<uint8_t>(Field(Surface, "Tint"));
    Out.Finishing = CopyTyped<uint8_t>(Field(Surface, "Finishing"));
    Out.Damage    = CopyTyped<uint8_t>(Field(Surface, "Damage"));
    Out.Index     = CopyTyped<uint32_t>(Field(Surface, "Index"));
    return Out;
}

template <size_t Count>
[[nodiscard]] std::array<double, Count> ReadTuple(const Value& Sequence)
{
    std::array<double, Count> Out {};
    if (Sequence.K != Kind::Array && Sequence.K != Kind::Typed) return Out;
    for (size_t I = 0u; I < Count; ++I) Out[I] = Script::ToNum(Script::ElementAt(Sequence, I));
    return Out;
}

[[nodiscard]] std::vector<std::string> KeysOf(const Value& Registry)
{
    std::vector<std::string> Out;
    for (const auto& Entry : Script::AsObject(Registry)->P) Out.push_back(Script::KeyName(Entry.first));
    return Out;
}

template <typename Scalar>
void Put(std::ofstream& Out, Scalar Item) { Out.write(reinterpret_cast<const char*>(&Item), sizeof(Scalar)); }

void PutInstance(std::ofstream& Out, const SurfaceBuffers& Surface, double X, double Y, uint32_t Flags, const std::array<double, 2>& Band)
{
    Put<float>(Out, static_cast<float>(X));
    Put<float>(Out, static_cast<float>(Y));
    Put<uint32_t>(Out, Flags);
    Put<float>(Out, static_cast<float>(Band[0]));
    Put<float>(Out, static_cast<float>(Band[1]));
    Put<uint32_t>(Out, static_cast<uint32_t>(Surface.VertexCount()));
    Put<uint32_t>(Out, static_cast<uint32_t>(Surface.Index.size()));
    Out.write(reinterpret_cast<const char*>(Surface.Position.data()), static_cast<std::streamsize>(Surface.Position.size() * sizeof(float)));
    Out.write(reinterpret_cast<const char*>(Surface.Tint.data()), static_cast<std::streamsize>(Surface.Tint.size()));
    Out.write(reinterpret_cast<const char*>(Surface.Finishing.data()), static_cast<std::streamsize>(Surface.Finishing.size()));
    Out.write(reinterpret_cast<const char*>(Surface.Index.data()), static_cast<std::streamsize>(Surface.Index.size() * sizeof(uint32_t)));
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

RollingStockGenerator::RollingStockGenerator(std::span<const uint8_t> CrashFieldBytes)
{
    Exports = Script::RollingStockExports();
    Fields  = Script::Null();
    if (!CrashFieldBytes.empty())
    {
        Value Bytes = Script::AllocateTyped(Script::TypedKind::Uint8, CrashFieldBytes.size());
        std::memcpy(Script::AsTyped(Bytes)->B->data(), CrashFieldBytes.data(), CrashFieldBytes.size());
        Fields = Script::New(Field(Exports, "CrashFieldRepository"), { Field(Exports, "CrashFieldHeader"), Bytes });
    }
}

Value RollingStockGenerator::ConstructUntyped(const TrainRequest& Request) const
{
    const Value Packed = Script::MakeObject({
        { Script::Intern("Seed"), Value(Request.Seed) },
        { Script::Intern("Consist"), Script::Str(Request.Consist) },
        { Script::Intern("CarCount"), Request.CarCount < 0 ? Script::Null() : Value(Request.CarCount) },
        { Script::Intern("Damage"), Script::Str(Request.Damage) },
        { Script::Intern("Severity"), Value(Request.Severity) },
        { Script::Intern("Stance"), Script::Str(Request.Stance) },
        { Script::Intern("Ground"), Script::Str(Request.Ground) },
        { Script::Intern("Overrides"), Script::NewObject() },
    });
    return Script::Call(Field(Exports, "ConstructTrain"), Value(), { Packed, Fields });
}

std::string RollingStockGenerator::Fingerprint(const Value& Train) const
{
    return Script::ToStr(Script::Call(Field(Exports, "FingerprintTrain"), Value(), { Train }));
}

GeneratedTrain RollingStockGenerator::Describe(const Value& Train) const
{
    GeneratedTrain Out;
    Out.Consist       = Text(Train, "Consist");
    Out.Label         = Text(Train, "Label");
    Out.Period        = Text(Train, "Period");
    Out.VehicleNumber = Text(Train, "VehicleNumber");
    Out.Fingerprint   = Fingerprint(Train);
    Out.Speed         = Number(Train, "Speed");
    Out.TotalLength   = Number(Train, "TotalLength");
    Out.TriangleCount = static_cast<uint64_t>(Number(Train, "TriangleCount"));
    const auto Body   = ReadTuple<3>(Field(Field(Train, "Livery"), "Body"));
    const auto Second = ReadTuple<3>(Field(Field(Train, "Livery"), "Second"));
    for (size_t I = 0u; I < 3u; ++I) { Out.LiveryBody[I] = static_cast<float>(Body[I]); Out.LiverySecond[I] = static_cast<float>(Second[I]); }
    for (const Value& Pitch : Script::AsArray(Field(Train, "Spacing"))->V) Out.Spacing.push_back(Script::ToNum(Pitch));

    for (const Value& Car : Script::AsArray(Field(Train, "Cars"))->V)
    {
        GeneratedCar Entry;
        Entry.Type = Text(Car, "Type"); Entry.Label = Text(Car, "Label"); Entry.Surface = Text(Car, "Surface"); Entry.Glazing = Text(Car, "Glazing");
        Entry.Gangway = Text(Car, "Gangway"); Entry.Damage = Text(Car, "Damage"); Entry.Bogie = Text(Car, "Bogie"); Entry.Coupling = Text(Car, "Coupling");
        Entry.FrontCoupling = Text(Field(Car, "Couplings"), "Front"); Entry.RearCoupling = Text(Field(Car, "Couplings"), "Rear");
        Entry.Length = Number(Car, "Length"); Entry.HalfWidth = Number(Car, "HalfWidth"); Entry.SillY = Number(Car, "SillY"); Entry.RoofY = Number(Car, "RoofY");
        Entry.GangwayReach = Number(Car, "GangwayReach");
        Entry.AnchorX = ReadTuple<2>(Field(Car, "AnchorX"));
        Entry.Band = ReadTuple<2>(Field(Car, "Band"));
        Entry.WireContact = Script::Truthy(Field(Car, "WireContact"));
        Entry.Lettering = ReadSurface(Field(Car, "Lettering"));
        for (const Value& Gear : Script::AsArray(Field(Car, "RunningGear"))->V)
            Entry.RunningGear.push_back({ Number(Gear, "X"), Text(Gear, "Key"), ReadTuple<3>(Field(Gear, "Shift")), Number(Gear, "Yaw") });
        Out.Cars.push_back(std::move(Entry));
    }
    for (const auto& Entry : Script::AsObject(Field(Train, "Surfaces"))->P) Out.Surfaces.emplace(Script::KeyName(Entry.first), ReadSurface(Entry.second));
    for (const auto& Entry : Script::AsObject(Field(Train, "Bogies"))->P)
    {
        GeneratedBogie Bogie;
        const Value Chassis = Field(Entry.second, "Chassis");
        Bogie.HasChassis = Chassis.K == Kind::Object;
        Bogie.Chassis = ReadSurface(Chassis);
        Bogie.WheelSet = ReadSurface(Field(Entry.second, "WheelSet"));
        for (const Value& Axle : Script::AsArray(Field(Entry.second, "AxlePositions"))->V) Bogie.AxlePositions.push_back(Script::ToNum(Axle));
        Bogie.WheelRadius = Number(Entry.second, "WheelRadius");
        Out.Bogies.emplace(Script::KeyName(Entry.first), std::move(Bogie));
    }
    for (const auto& Entry : Script::AsObject(Field(Train, "Couplings"))->P)
        Out.Couplings.emplace(Script::KeyName(Entry.first), GeneratedCoupling { ReadSurface(Field(Entry.second, "Surface")), Number(Entry.second, "Reach"), Number(Entry.second, "Height"), Number(Entry.second, "Setback") });
    return Out;
}

GeneratedTrain RollingStockGenerator::ConstructTrain(const TrainRequest& Request) const { return Describe(ConstructUntyped(Request)); }

std::vector<std::string> RollingStockGenerator::ListConsists() const { return KeysOf(Field(Exports, "Consists")); }
std::vector<std::string> RollingStockGenerator::ListCarTypes() const { return KeysOf(Field(Exports, "CarTypes")); }
std::vector<std::string> RollingStockGenerator::ListDamageStates() const { return KeysOf(Field(Exports, "DamageDefinitions")); }
std::string RollingStockGenerator::ResolveConsist(uint32_t Seed) const { return Script::ToStr(Script::Call(Field(Exports, "ResolveConsist"), Value(), { Value(Seed) })); }

void WritePreviewDump(const GeneratedTrain& Train, const std::string& Path)
{
    std::ofstream Out(Path, std::ios::binary);
    uint32_t Count = 0u;
    for (const GeneratedCar& Car : Train.Cars)
    {
        Count += 2u + (Train.Surfaces.count(Car.Gangway) ? 1u : 0u);
        for (const RunningGearPlacement& Gear : Car.RunningGear)
        {
            const GeneratedBogie& Bogie = Train.Bogies.at(Gear.Key);
            Count += (Bogie.HasChassis ? 1u : 0u) + static_cast<uint32_t>(Bogie.AxlePositions.size());
        }
    }
    Put<uint32_t>(Out, 0x44505352u); // "RSPD"
    for (const float Channel : Train.LiveryBody) Put<float>(Out, Channel);
    for (const float Channel : Train.LiverySecond) Put<float>(Out, Channel);
    Put<uint32_t>(Out, Count);
    double Offset = 0.0;
    const std::array<double, 2> NoBand { 1.0, -1.0 };
    for (size_t I = 0u; I < Train.Cars.size(); ++I)
    {
        const GeneratedCar& Car = Train.Cars[I];
        Offset += Train.Spacing[I];
        PutInstance(Out, Train.Surfaces.at(Car.Surface), -Offset, 0.0, 0u, Car.Band);
        PutInstance(Out, Train.Surfaces.at(Car.Glazing), -Offset, 0.0, 1u, Car.Band);
        if (Train.Surfaces.count(Car.Gangway)) PutInstance(Out, Train.Surfaces.at(Car.Gangway), -Offset - Car.Length / 2.0 - Car.GangwayReach / 2.0, 0.0, 2u, NoBand);
        for (const RunningGearPlacement& Gear : Car.RunningGear)
        {
            const GeneratedBogie& Bogie = Train.Bogies.at(Gear.Key);
            if (Bogie.HasChassis) PutInstance(Out, Bogie.Chassis, -Offset + Gear.X, 0.0, 2u, NoBand);
            for (const double Axle : Bogie.AxlePositions) PutInstance(Out, Bogie.WheelSet, -Offset + Gear.X + Axle, Bogie.WheelRadius, 2u, NoBand);
        }
    }
}

#if defined(FRONTIER_ROLLINGSTOCK_STRUCTURAL_BRIDGE)
void AppendToBuildingSurface(const SurfaceBuffers& Buffers, uint32_t Component, Structural::BuildingSurface& Target)
{
    const uint32_t Base = static_cast<uint32_t>(Target.Points.size());
    for (size_t I = 0u; I < Buffers.VertexCount(); ++I)
    {
        Structural::SurfacePoint Point {};
        Point.Position   = { Buffers.Position[I * 3u], Buffers.Position[I * 3u + 1u], Buffers.Position[I * 3u + 2u] };
        Point.Normal     = { Buffers.Normal[I * 4u] / 32767.0f, Buffers.Normal[I * 4u + 1u] / 32767.0f, Buffers.Normal[I * 4u + 2u] / 32767.0f };
        Point.Pigment    = { Buffers.Tint[I * 4u] / 255.0f, Buffers.Tint[I * 4u + 1u] / 255.0f, Buffers.Tint[I * 4u + 2u] / 255.0f };
        Point.Along      = Buffers.Rest[I * 3u];
        Point.Across     = Buffers.Rest[I * 3u + 1u];
        Point.Weathering = Buffers.Damage[I * 4u + 2u] / 255.0f;
        Point.Component  = Component;
        Point.Finish     = Buffers.Finishing[I * 4u + 1u] > 127u ? Structural::FinishCategory::Galvanised : Structural::FinishCategory::PaintedMetal;
        Target.Points.push_back(Point);
    }
    for (const uint32_t Corner : Buffers.Index) Target.Triangles.push_back(Base + Corner);
}
#endif

} // namespace Frontier::GeometrySpace::RollingStock
