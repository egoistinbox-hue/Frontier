# Frontier C++20 Communications & Satellite Exhibits

Zero-dependency **C++20** procedural 3D generator and **Position-Based Verlet wire simulator** for telecommunication towers, modular RF equipment, and satellite ground-station dishes. Output is rendered in the Frontier HTML/WebGL viewer (`src/scene/commsExhibits.ts`) under the **Comms** showcase tab, and exported as standalone zero-texture binary glTF 2.0 (`.glb`) assets.

## Build & Regenerate

```bash
cd exhibits
make run          # compiles build/frontier_comms and writes ../public/exhibits/*.{glb,wires.json}
```

## Source Layout

| File | Role |
| --- | --- |
| `comms_math.hpp` | Right-handed Y-up `Vec3`, column-major `Mat4`, orthonormal basis frames, `SplitMix64` PRNG, sRGB→linear conversion |
| `comms_mesh.hpp` | Indexed per-material `MeshBuilder` (beveled prisms, lofts, cylinders, tori, struts, parallel-transport tubes, geodesic domes, grated decks, handrails) + hierarchical `ExhibitNode` |
| `comms_wire_sim.hpp` | Damped **Verlet/PBD rope & cable simulator** (gravity, Gauss-Seidel distance constraints, tapered vertical pole collision, coiled slack loops) exporting both baked GLB tubes (`BakedWires`) and companion `*.wires.json` rest polylines |
| `comms_glb.hpp` | Standalone binary **glTF 2.0** (`.glb`) writer with exact `POSITION` `min`/`max`, hierarchical translation pivots (`AzimuthPivot`, `ElevationPivot`), and physical PBR glass extensions (`KHR_materials_ior`, `clearcoat`, `transmission`, `volume`, `iridescence`) |
| `comms_parts.hpp` | Reusable telecom hardware builders returning exact world-space RF port anchors |
| `comms_towers.hpp` | `comms_cell_monopole`, `comms_urban_spine`, `comms_radar_tower`, `comms_equipment_kit` |
| `comms_dishes.hpp` | Shared `addParabolicDishAssembly()` + `comms_telemetry_dish`, `comms_alpine_relay`, `comms_vla_radio`, `comms_trench_array` |
| `comms_main.cpp` | CLI entry point emitting all 8 exhibits |

## Real-World Equipment Glossary

- **Monopole Mast** — Tapered 12-sided galvanized tubular steel pole joined by slip-joint collars and a bolted base flange.
- **Sector Antenna (Panel Antenna)** — Tall rectangular fiberglass radome panel radiating a 120° horizontal cellular sector (4G LTE / 5G NR), tilted slightly downward via a **mechanical downtilt scissor bracket** and a **RET (Remote Electrical Tilt)** actuator.
- **Massive MIMO AAU (Active Antenna Unit)** — Compact 5G C-band/n78/mmWave antenna with integrated beamforming transceivers and a dark **finned aluminum heatsink** backplate.
- **RRU / RRH (Remote Radio Unit / Head)** — Weatherproof transceiver box mounted directly behind the antennas (minimizing coaxial RF loss) with side cooling fins.
- **TMA / RET / Combiner (Tower-Mounted Amplifier / Diplexer)** — Compact canister that filters/amplifies weak uplink signals or combines multiple frequency bands onto one feeder.
- **Microwave Backhaul Drum Dish** — Circular shielded parabolic point-to-point link dish with a weather-sealed flat **radome cover** and rear **ODU (Outdoor Unit)** transceiver.
- **Coaxial Feeder Trunk, Jumper Cables & Drip Loops** — Thick corrugated black coax/hybrid-fiber trunks climbing the mast; flexible jumpers exit antenna ports in U-shaped **drip loops** so rainwater sheds off instead of entering connectors, with spare lengths bundled in **slack coils**.
- **Ice Bridge & BTS Cabinet** — Overhead grated steel cable tray shielding feeder trunks from falling ice as they run from the mast to the ground **BTS (Base Transceiver Station)** / power-rectifier shelter cabinets.
- **Aviation Obstruction Beacon** — Pulsing red or amber **Fresnel glass** warning strobe mounted at the apex/corners for aircraft safety.
- **Cosecant-Squared Surveillance Radar** — Rotating curved parabolic-bar scanning reflector backed by an open tubular **space-frame truss**, illuminated by a forward **V-boom offset feed horn** over a square **X-braced lattice tower**.
- **Parabolic Cassegrain Satellite Dish** — Segmented concave aluminum reflector, radial/concentric ribs, open 3D **backing truss**, **quadrupod feed struts** (solid or lattice), central conical **primary feed horn**, and secondary hyperbolic **sub-reflector** / **LNB (Low-Noise Block downconverter)** mounted on an **Az-El (Azimuth-Elevation) pedestal** or **alidade gantry** driven by a curved **elevation bull-gear arc**.
- **Geodesic Radome** — Faceted triangular weatherproof composite sphere protecting sensitive tracking radar/telemetry electronics from snow and high alpine wind.
