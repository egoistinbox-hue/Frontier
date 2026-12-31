#============================================================================================================================================
#                                                         SHIPWRIGHTSOURCES.CMAKE
#============================================================================================================================================
# 🧩 Source lists of the vessel module, relative to the repository root. Included by the root CMakeLists.txt and by the stand-alone exhibit build.

# New units owned by the vessel module
set(SHIPWRIGHT_ENGINE_SOURCES
    Engine/GeometrySpace/Fracture/FibrousSplintering.cpp
    Engine/GeometrySpace/Procedural/Nautical/FigureheadSculpture.cpp
    Engine/GeometrySpace/Procedural/Nautical/GroundField.cpp
    Engine/GeometrySpace/Procedural/Nautical/HullConstruction.cpp
    Engine/GeometrySpace/Procedural/Nautical/HullForm.cpp
    Engine/GeometrySpace/Procedural/Nautical/OutfitConstruction.cpp
    Engine/GeometrySpace/Procedural/Nautical/ProwConstruction.cpp
    Engine/GeometrySpace/Procedural/Nautical/RigConstruction.cpp
    Engine/GeometrySpace/Procedural/Nautical/SternConstruction.cpp
    Engine/GeometrySpace/Procedural/Nautical/TimberLedger.cpp
    Engine/GeometrySpace/Procedural/Nautical/VesselConstruction.cpp
    Engine/GeometrySpace/Procedural/Nautical/VesselRegistry.cpp
    Engine/GeometrySpace/Procedural/Nautical/VesselSpecification.cpp
    Engine/GeometrySpace/Procedural/Nautical/WreckConstruction.cpp
    Engine/GeometrySpace/Procedural/Nautical/WreckRegistry.cpp
    Engine/SimulationSpace/Deformable/RiggingDynamics.cpp
    Engine/SimulationSpace/Fluid/OceanSpectrum.cpp
    Engine/SimulationSpace/StructuralSpace/BakedEventPlayback.cpp
    Engine/SimulationSpace/StructuralSpace/BondedStructure.cpp
    Engine/SimulationSpace/StructuralSpace/BondedStructureSolver.cpp
    Engine/SimulationSpace/StructuralSpace/PrebakedWreck.cpp
    Engine/SimulationSpace/StructuralSpace/VesselDamage.cpp
    Engine/SimulationSpace/StructuralSpace/VesselDestruction.cpp
    Engine/SimulationSpace/StructuralSpace/VesselStructure.cpp
)

# Existing engine units the module builds on. The root build already compiles them; only the stand-alone build needs this list
set(SHIPWRIGHT_REUSED_SOURCES
    Engine/GeometrySpace/Fracture/ConvexPartitioning.cpp
    Engine/GeometrySpace/Fracture/EngineeringBakedFracture.cpp
    Engine/GeometrySpace/Fracture/FastRuntimeFracture.cpp
    Engine/GeometrySpace/Fracture/FractureMaterialRepository.cpp
    Engine/GeometrySpace/Network/PolygonNetwork.cpp
    Engine/GeometrySpace/Primitives/WatertightSewing.cpp
    Engine/SimulationSpace/Deformable/ConflictColorPartitioner.cpp
    Engine/SimulationSpace/Deformable/DeformablePhysicsCoupling.cpp
    Engine/SimulationSpace/Deformable/NeoHookeanTetSolver.cpp
    Engine/SimulationSpace/Deformable/PneumaticTireSolver.cpp
    Engine/SimulationSpace/Deformable/TetrahedralSolidBuilder.cpp
    Engine/SimulationSpace/Deformable/XpbdConstraintSolver.cpp
    Engine/SimulationSpace/ForceFields/ForceFieldSampler.cpp
    Engine/SimulationSpace/PhysicsSpace/BroadphaseSolver.cpp
    Engine/SimulationSpace/PhysicsSpace/CollisionDetection.cpp
    Engine/SimulationSpace/PhysicsSpace/ConstraintSolver.cpp
    Engine/SimulationSpace/PhysicsSpace/FractureSimulationRunner.cpp
    Engine/SimulationSpace/PhysicsSpace/PhysicsExtension.cpp
    Engine/SimulationSpace/PhysicsSpace/RigidBodyDynamics.cpp
)
