# Mega Plant — Interactive HTML Environment

**Requested:** A separate HTML level inspired by the three supplied industrial-hangar references: enormous scale,
realistic materials, engineering detail, interactive robots, machinery and cranes. **No people.**

| Scope | Implementation direction |
| :--- | :--- |
| Separate entry point | `MegaPlant.html`; browser-only prototype under `Experimental/MegaPlant/`. Existing AutoSpace and engine code stay untouched. |
| Reuse | The repository's existing local Three.js and OrbitControls; existing local DM Sans / technical fonts; existing HTTP launcher. No CDN requests. |
| Facility | Four navigable elevations in one continuous monumental manufacturing hall: production, fabrication, engineering and overhead gantry. |
| Geometry | Original 3D lifter robots, articulated manufacturing arms, a traversing overhead crane, presses, conveyors, tanks, pipes, stairs, catwalks, cable trays, pallets and service vehicles. |
| Visual direction | Worn graphite steel, desaturated painted machinery, safety-yellow gantries, pale overhead illumination, atmospheric depth and restrained orange/cyan indicators. |
| Interaction | Click-to-inspect equipment, robot calibration cycles, crane travel/hoist controls, machine operation, orbit/free-flight navigation, pause, lighting and PNG capture. |
| Detail / scope honesty | Visually engineered procedural geometry, not fabrication-ready CAD, structural certification or a safety-rated industrial simulator. |
| Verification | Chromium/WebGL 2 initialization passed; four level views captured and inspected. Final interaction, portable-file and mobile verification underway. |

Source references supplied by the user guide architectural rhythm, industrial scale and lighting; no reference screenshot
is used as a fake 3D viewport. All facility geometry renders live in WebGL.


## Working Implementation — 2026-12-03

| Deliverable | Result |
| :--- | :--- |
| Portable page | `MegaPlant.html` embeds its complete module set, fonts and licenses; approximately 1.37 MB. |
| Editable sources | `Experimental/MegaPlant/{MegaPlant.js,PlantGeometry.js,PlantOptics.js,MegaPlant.css}`. |
| Rebuild | `python3 Automation/BuildMegaPlant.py`; `--check` verifies reproducibility. |
| Equipment | 16 inspectable entries: three heavy lifters, six articulated arms, two presses, two conveyors, one travelling crane, one thermal plant and one three-cell machining group. |
| Environment | Four structural elevations, stairs, maintenance portals, hydraulic equipment, bolted flanges, pressure dials, pipe stillages, cable reels, tool benches, compressor, cabinets, racks and autonomous carts. |
| Rendering | Local Three.js r187, metallic/roughness materials, environment reflections, PCF directional shadows, multisampled HDR colour, depth-based contact darkening, glare and atmospheric fog. Not path-traced. |
| Browser evidence so far | Actual Chromium screenshots inspected for production, fabrication, engineering and gantry views. Final captures will be published after equipment/mobile checks. |
| Remaining checks | Calibration, three crane controls, machine pause/resume, picking, navigation, roof section, lighting, help/directory, PNG export, narrow layout and offline operation. |

Equipment capacities, pressures and positioning figures are nominal design-study specifications, not calculated or certified ratings.
The free-flight camera is an inspection tool without walking collisions; equipment motion is kinematic, not a physics or safety simulation.
No native engine source, AutoSpace content or fluid implementation has been changed.
