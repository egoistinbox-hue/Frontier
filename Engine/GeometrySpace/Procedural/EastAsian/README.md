# `Engine/GeometrySpace/Procedural/EastAsian/`

> **TL;DR**: A joinery foundation for East Asian work (plans, mouldings, lattice, brackets, tiled eaves, pedestals, skins, fittings) and, on top of it, 28 lanterns. The foundation has no fixed scale: the same calls raise a 5 cm satellite lantern and a 4 m pavilion bay.

---

## Layers

| Layer | Units | Knows about |
| :--- | :--- | :--- |
| `../Structural/` *(extended)* | `BuildingAssembly::AdmitShaped`, `DecorateShaped`, `SurfaceContactAudit` | Components, envelopes, weight, contact |
| Foundation | `PlanFigure`, `ProfileSurface`, `SculptedOrnament`, `TimberJoinery`, `EavesConstruction`, `SuspensionFitting` | Joinery at any scale; nothing about lanterns |
| `Lantern/` | `LanternGenerator`, four libraries, `LanternGeometryGenerator` | The 28 lanterns only |

Dependencies point downward only. A building generator should sit beside `Lantern/` and include the foundation, never the lantern files.

## Foundation units

| Unit | Gives you |
| :--- | :--- |
| `PlanFigure` | Polygon, rectangle, circle, lobed flower or free outline, with mitred offsets. Seats a working plane on any side or corner |
| `ProfileSurface` | Sweeps, turnings, plan courses, silhouettes, cut boards, thin sheets, lotus petals, splines, volutes |
| `SculptedOrnament` | Dragon head sculpted once from a distance field, placed at any scale: lantern spines, hip beasts, ridge ends |
| `TimberJoinery` | Posts, round columns on stone feet, tenoned rails, boards, eight lattices, aprons, spandrels, balustrades, arched spines |
| `EavesConstruction` | Bracket clusters sized by one timber grade, swept tiled roofs with lifted corners, sumeru pedestals |
| `SuspensionFitting` | Silk and paper panes with brushwork, ribbed skins, finials, cords, chains, bells, bead strings, tassels, candles, oil dishes |

Every `Admit…` function takes a `JoineryBench` (register, random stream, group, finishes) and keeps nothing of its own.

## Raising a building

```cpp
JoineryBench     Bench { Assembly, Assembly.Random.Derive(1u) };
const PlanFigure Plan = PlanFigure::FormulateRectangle(12.0f, 7.5f);          // [m]

const float Floor = AdmitPedestal(Bench, Plan.Enlarge(1.2f), 0.0f, Terrace);
AdmitColumns(Bench, Plan, Floor, Floor + 4.2f, 0.18f, Terrace.Stone);
AdmitRails(Bench, Plan, 0.0f, Floor + 4.0f, 0.18f, 0.34f, false);
AdmitBracketRing(Bench, Plan, 0.0f, Floor + 4.2f, 4u, Cluster);               // Cluster.TimberGrade = 0.10f
const EavesOutline Tips = AdmitEaves(Bench, Plan, Eaves);                     // CrownOffset = −3.75f closes a hipped ridge

const ContactReport Report = AuditSurfaceContact(Assembly, { SupportCategory::Ground, 0.0f, 0.004f });
```

`Exhibits/AsianLanterns/Code/PavilionProof.cpp` is a complete working example of this and runs in the validation suite.

| Next for buildings | Where it fits |
| :--- | :--- |
| Rows of interior columns | Call `AdmitColumns` once per plan ring, or add a grid form to `PlanFigure` |
| Hip-and-gable and gabled roofs | New specification beside `EavesSpecification`; reuse `EvaluateEaves` for the lower slopes |
| Doors and sash windows | `AdmitLattice` on a `PlaneSeat` already fills any opening |
| Load and capacity rules | Admit plain timbers through `BuildingAssembly::Admit` and run the existing `AuditAssembly` |

## What was added to `Structural/`

| Change | Effect on existing generators |
| :--- | :--- |
| `StockCategory` 20–30, `FinishCategory` 19–33, `JointCategory` 8–9 | None. Appended after the last entry, as the header asks |
| `BuildingAssembly::AdmitShaped`, `DecorateShaped` | None. New functions; envelope and weight are measured from the authored surface |
| `SurfaceContactAudit.{h,cpp}` | None. New unit |

💡 `AuditAssembly` compares boxes, which says little about swept, turned or stretched parts. `AuditSurfaceContact` works on the triangles: each component must reach its support through surfaces within `Reach` of each other. It also reports inward-facing parts, lanterns that hang out of plumb and standing work that would overturn.

## Lanterns

```cpp
LanternWork         Work   = ConstructLantern(LanternProgramme::SpinedPalace, 7u);
const ContactReport Report = AuditSurfaceContact(Work.Assembly, Work.Policy);
Work.Assembly.FinalizeGeometry();                // normals; triangles grouped by component
for (const LightStation& Light : Work.Lights) {} // flame positions for the renderer
```

| Category | Tokens |
| :--- | :--- |
| Palace | `hex` `spined` `octagon` `ribbed` `horn` `fangsheng` |
| Ceremonial | `pagoda` `mother` `canopy` `zoumadeng` `lotus` `kiriko` `cheongsa` |
| Facade | `gate` `fish` `hoian` `chochin` `gifu` `string` `bracket` `oriel` `tsuridoro` |
| Street | `road` `imperial` `mast` `dragonmast` `kasuga` `tsuji` |

`RegisterLanternGenerators(Registry)` offers them to the procedural registry as `lantern.<token>` in the `Architectural` category, with one part group per finish. It is opt-in, like `RegisterArborealGenerators`.

## Limits

- Geometry is built at rest. Swinging cords, tassels and lanterns exist in the web demo only; `SimulationSpace/Deformable/RiggingDynamics` is the natural place for them.
- Calligraphy and the painted silks of the web demo are replaced by brushed plum, bamboo, grass and mountain strokes.
- The seeds use the engine's own random stream, so seed 7 here is not seed 7 in the browser. The ranges are the same.
- The contact audit proves that parts touch. It does not calculate strength.
