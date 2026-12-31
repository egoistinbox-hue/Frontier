#==========================================================================================================================================
#                                                        ASIANLANTERNSOURCES.CMAKE
#==========================================================================================================================================
# 🧩 The one source list shared by the stand-alone exhibit build; the root CMakeLists.txt lists the same files inside FrontierEngine

set(ASIAN_LANTERN_REUSED_SOURCES
    Engine/Codecs/LosslessPngEncoder.cpp
    Engine/GeometrySpace/Procedural/Structural/AssemblyAudit.cpp
    Engine/GeometrySpace/Procedural/Structural/BuildingAssembly.cpp
    Engine/GeometrySpace/Procedural/Structural/StockSurface.cpp
)

set(ASIAN_LANTERN_ENGINE_SOURCES
    Engine/GeometrySpace/Procedural/Structural/SurfaceContactAudit.cpp
    Engine/GeometrySpace/Procedural/EastAsian/EavesConstruction.cpp
    Engine/GeometrySpace/Procedural/EastAsian/PlanFigure.cpp
    Engine/GeometrySpace/Procedural/EastAsian/ProfileSurface.cpp
    Engine/GeometrySpace/Procedural/EastAsian/SculptedOrnament.cpp
    Engine/GeometrySpace/Procedural/EastAsian/SuspensionFitting.cpp
    Engine/GeometrySpace/Procedural/EastAsian/TimberJoinery.cpp
    Engine/GeometrySpace/Procedural/EastAsian/Lantern/CeremonialLanternLibrary.cpp
    Engine/GeometrySpace/Procedural/EastAsian/Lantern/FacadeLanternLibrary.cpp
    Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternGenerator.cpp
    Engine/GeometrySpace/Procedural/EastAsian/Lantern/PalaceLanternLibrary.cpp
    Engine/GeometrySpace/Procedural/EastAsian/Lantern/StreetLanternLibrary.cpp
)
