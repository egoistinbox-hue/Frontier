# 🏗️ StudioKit CAD Prop Import · Scene Prop Replacement Report

## 📝 Executive Summary

Imported the SolidArc **StudioKit** equipment library (`Automation/StudioKit/`, `Tools/StudioKitViewer/`, `Content/Geometry/StudioKit/*.glb`, `Content/SolidArc/StudioKit/*.solidarc`) from `origin/arena/51f3c38f-frontier` (`8983dc4`) onto `arena/e55bb220-frontier` and replaced every procedural prop across all six WebGPU studio scenes in `Experimental/SurfelGiStudio/` with engineered glTF 2.0 `.glb` CAD models.

---

## 🧱 Imported StudioKit Workspace Inventory

| Directory | Contents | Count |
| :--- | :--- | :---: |
| `Automation/StudioKit/` | SolidArc parametric builders (`Lighting.py`, `Grip.py`, `Camera.py`, `CineCameras.py`, `SetFans.py`, `Fixtures.py`, `Garage.py`, `Materials.py`, `BuildStudioKit.py`) | `37` files |
| `Content/Geometry/StudioKit/` | Binary glTF 2.0 `.glb` studio, lighting, camera, grip, fan, fixture, garage, cone, industrial props | `72` `.glb` |
| `Content/SolidArc/StudioKit/` | Matching `.solidarc` parametric specifications | `72` `.solidarc` |
| `Tools/StudioKitViewer/` | Interactive WebGL2 StudioKit viewer | `12` files |

---

## ⚙️ Runtime Architecture Upgrades

1. **Zero-Dependency glTF 2.0 Binary Reader (`Source/Geometry/StudioKitPropLoader.js`)**
   - Decodes `POSITION`, `NORMAL`, `uint16`/`uint32` index buffers, full glTF node TRS hierarchies (`translation`, quaternion `rotation`, `scale`, `matrix`), and composite multi-part assemblies (`CameraTripod.glb` + `ProductionCinemaCamera.glb`, `BallHeadTravelTripod.glb` + `MediumFormatStudioCamera.glb`, `CameraSliderTrack.glb` + `CompactCinemaCamera.glb`, `CStandGripArm.glb` + `SolidFlag.glb` + `SandBag.glb`, `AppleBox.glb` + `CableCoil.glb` + `SandBag.glb`, and `LightingTruss.glb` overhead spans).
2. **101-Material SolidArc PBR Finish Calibration (`Source/Levels/StudioMaterialPalette.js`)**
   - Added 12 dedicated StudioKit material slots (`34..45`, `BaseCount: 46` within `MaxSlots = 64`): `KitAnodizedBlack`, `KitSatinAluminium`, `KitBrushedSteel`, `KitTurnedBrass`, `KitAnodizedBlue`, `KitFresnelOptic`, `KitLampEmissive`, `KitDiffusionSilk`, `KitSilverBounce`, `KitPowderWhite`, `KitTrafficOrange`, and `KitMattPolymer`, mapping all `101` `StudioFinishes` keys.
3. **Shared `rigKey` BLAS4 & Surfel LOD Forest Deduplication (`WebGpuSurfelGiEngine.js`, `SurfelResidencyCore.js`, `WorldSurfelCompiler.js`)**
   - Identical StudioKit rigs within a lobby or across lobby switches share one cached `BLAS4`, one raster vertex slice, and one worker `SurfelLodForest`, while each instance maintains independent world transforms, coupled IES/Area luminaires, and 3D Transform Gizmo picking.
4. **Repository-Root `.glb` HTTP Routing (`Experimental/SurfelGiStudio/Serve.py`)**
   - Added `model/gltf-binary` MIME registration and safe realpath-bounded `/Content/Geometry/StudioKit/*.glb` routing in `StudioNoCacheHandler`.

---

## 📊 Scene-by-Scene StudioKit Prop Replacement Summary

| Index | Scene | StudioKit `.glb` Props Active | Prop Instances | Prop Triangles | Active Luminaires |
| :---: | :--- | :--- | :---: | :---: | :---: |
| `0` | **Studio 1: Editorial BTS Cyclorama** | 1:1 SI coupe (`4.60×1.31m`), pitch-black ceiling, semi-gloss white stage pad, `8.8×4.2m` razor-thin Overhead Silk, `CameraTripod` + `ProductionCinemaCamera`, Minimalist Hairpin Tethering Table & Laptop, peripheral `LedPanelLight`, `FresnelSpotLight`, `ParabolicSoftbox` | `6` | `151,148` | `6` |
| `1` | **Studio 2: Symmetrical Bounce HMI** | 1:1 SI coupe (`4.60×1.31m`), smooth white 3-wall cove & white ceiling, dark concrete seam & cable snake, `10.2×4.9m` Space Silk, symmetrical non-inverted `33°` White Bounce Boards (inner edge on floor, outer edge on slotted black risers) + outward/upward Floor Floods, `2×` back-cove-aimed Blue Arri HMI Stands | `5` | `3,572` | `8` |
| `2` | **Studio 3: Warehouse HVAC Corner Cove** | 1:1 SI coupe (`4.60×1.31m`), sculptural L-corner white infinity cove, dark satin burnished warehouse concrete, exposed rafters & galvanized HVAC ducts, gallery-clean `7.6×4.0m` black Architectural Overhead Softbox | `1` | `164` | `3` |
| `3` | **Classic 1: Cyclorama Studio** | `FresnelSpotLight`, `ParabolicSoftbox`, `LedPanelLight`, `StripSoftbox`, `CameraTripod` + `ProductionCinemaCamera`, `BallHeadTravelTripod` + `MediumFormatStudioCamera`, `VideoVillageCart`, `AppleBox` + `SandBag` + `CableCoil`, `LightingTruss` | `9` | `309,946` | `26` |
| `4` | **Classic 2: Forest Soundstage** | `LargeDrumSetFan`, `PedestalSetFan`, `CobMonolightFresnel`, `ParabolicSoftbox`, `LedPanelLight`, `EllipsoidalProfileSpot`, `VideoVillageCart`, `CameraTripod` + `ProductionCinemaCamera`, `LightingTruss` | `9` | `315,810` | `32` |
| `5` | **Classic 3: Racing Pit Garage** | `TwoPostVehicleLift`, `Workbench`, `2× RollingToolCabinet`, `TyreCarouselRack`, `HydraulicFloorJack`, `GasCylinderTrolley`, `VideoVillageCart`, `FloorTurboFan`, `RacingPylon`, `WarningCone` | `11` | `128,078` | `39` |

---

## 🧪 Verification Results

- ✅ **Live HTTP `.glb` Delivery (`0.0.0.0:8085`)**: Verified `HTTP 200 OK` (`model/gltf-binary`) across every referenced `/Content/Geometry/StudioKit/*.glb` endpoint.
- ✅ **6-Lobby BVH4 + Raycast Picking**: Verified `buildMeshBlas4`, `assembleMultiBlasSceneBvh`, `buildMultiBlasTlasTail`, and local-space `raycastBlasLocal` hits across all `51` placed StudioKit prop instances (`0` misses).
- ✅ **Dynamic Surfel Residency & Coupled Luminaires**: Verified `SurfelResidencyCore.init()` (`32,819` active surfels, `121,305` forest nodes in Studio 1) and incremental `SurfelResidencyCore.update()` (`143` moved prop surfels + `2` toroidal clipmap grid uploads on gizmo translation/rotation).
