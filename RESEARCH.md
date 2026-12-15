# Research notes — growth systems and the racing adaptation

## Original botanical experiment

The following notes describe the retained `src/growth.js` module, not the directed spline hazards used by the racing level.

## 1. Space colonization rather than a prerecorded tree

**Runions, A., Lane, B., & Prusinkiewicz, P. (2007). _Modeling Trees with a Space Colonization Algorithm_. Eurographics Workshop on Natural Phenomena.**

https://algorithmicbotany.org/papers/colonization.egwnp2007.pdf

The paper distributes attraction points inside a growth envelope. Points influence nearby nodes; averaged normalized directions produce new segments; reached points are removed. It also discusses tropisms and branch-thickness hierarchies. This allows growth architecture to respond to spatial resources, unlike replaying a fixed mesh or blindly repeating a branching grammar.

**Implementation:** separate crown and underground resource populations; nearest eligible node association; averaged attraction direction; resource consumption; a spatial hash; bounded curvature; lateral-growth cooldown; a downstream-load radius approximation. This is an adaptation, not an exact reproduction. In particular, live root collision steering and persistent heading are additional procedural rules.

## 2. Obstacle responses are directional growth, not rubber deformation

**Del Bianco, M. (2021). _How plants get round problems: new insights into the root obstacle avoidance response_. New Phytologist. DOI: 10.1111/nph.17419.**

https://nph.onlinelibrary.wiley.com/doi/10.1111/nph.17419

This commentary describes the combination of touch response and gravity response in root obstacle avoidance, including the different roles and timing of hormone/signaling pathways. It supports the visual design of bending around an obstacle and subsequently resuming downward exploration, but not a claim that a simple vector field captures the underlying biology.

**Implementation:** look-ahead distance-field steering removes inward motion and preserves a tangential component; gravity remains a separate directional bias; sampled collision checks reject invalid new segments. Moving rocks affects future growth. Existing roots are not deformed, and obstacles cannot be placed through established wood. Box obstacles use an actual box distance field rather than a spherical approximation.

## 3. Browser implementation precedent

**Webb, J. _Space colonization branching experiments in JavaScript_.**

https://www.jasonwebb.io/space-colonization-branching-experiments-in-javascript

This practical exploration describes resource distributions, obstacle exclusion, and thickness accumulation for organic branching structures. It reinforces using resource distributions as an artistic growth control rather than directly sculpting every segment.

**Implementation:** different resource envelopes and crown biases give architectural presets; extra resource points around a water marker influence nearby roots. A resource-field toggle makes this mechanism observable. Water is a control metaphor, not a solved hydrological field.

## Rendering and interaction decisions

- Analytic obstacle volumes keep live queries inexpensive and testable.
- Instanced tapered-by-radius segment chains, junctions, foliage, and tips avoid thousands of individual draw calls. The small per-segment radius changes approximate a continuous taper.
- Procedural bark grain and pointed, slightly curved leaf geometry need no external asset downloads.
- Seeded pseudorandomness gives reproducible experiments. Interface changes affect future simulation steps rather than substituting canned animations.
- The crown and underground geometry share a 3D world. Orbiting and root/canopy camera framing reveal their spatial structure; the soil layer is a transparent reference, not a volume rendering.
- Finite geometry budgets prevent runaway branching. Settlement means local resources are exhausted/unreachable, not that a biological plant has reached maturity.

## What this does not establish

Visual plausibility is not physiological accuracy or photorealism. Species presets, pipe-like thickness, gravity, and attraction fields are approximations. The model does not simulate cambium, hormones, cellular elongation, root hairs, soil mechanics, hydraulic transport, seasonal growth, or root grafting. Resource competition reduces crowding but does not guarantee intersection-free roots. It is an interactive research-informed graphics experiment, not a predictive plant model.


## Racing adaptation: Overgrowth Run

The user subsequently requested a forest race in which ground roots and road-reaching branches are gameplay obstacles, with no leaves. The main demo is now that racing level. The earlier biological graphics study remains as a tested source module.

### Why directed growth instead of unconstrained colonization?

For a race, readability and a reliably traversable gap matter more than unconstrained resource exploration. `src/race.js` generates seeded cubic-spline root and branch structures. Their main axis reveals tip-first; laterals reveal later. Activation is based on player proximity, and extension proceeds in simulation time. These are real-time growing meshes, but the eventual paths are art-directed, not the output of a physiological plant simulation or the original colonization model.

Hazards alternate entry sides, preserve a safe corridor, and present approach-distance warnings. Roots begin below the ground surface and extend into a raised arch over the tarmac. Branches start at roadside trunks and bend down into the vehicle corridor. No foliage is constructed. The fixed course has twenty growth zones and two racing paces.

### Shared geometry and swept collisions

Rendering and collision use the same clipped segment iterator. Newly unrevealed wood has no collision volume. The buggy is approximated by overlapping spheres swept along its path in road coordinates. Closest-distance tests between finite 3D segments follow the approach described in Christer Ericson, _Real-Time Collision Detection_ (2005), section 5.1.9. This is a numerical/graphics implementation reference, not evidence of botanical realism.

### Known approximations

Trees and roadside props are scenery; only the growing road obstacles have gameplay colliders. The road is fixed across seeds, while forest placement and hazard form/position vary. There are no soil-displacement, hormonal, plant-mechanics, or root–root contact solvers. Secondary growth is not biologically timed. The result is an arcade interaction design grounded in visually understandable woody extension, not a predictive plant model.

## Current scene: exposed, surface-constrained growth

The user rejected the race HUD/timer and the crude growth arches. The current entry point is a UI-free surface-growth scene. The race module is retained for provenance/tests but is no longer the running application.

`SurfaceGrowth` integrates tip motion at 30 fixed steps/second. Directional persistence and bounded curvature are combined with local resource influence, spatially correlated arclength noise, crowding bias, and ellipse-footprint obstacle steering. Lateral primordia are scheduled at older parent sites and emerge after a delay. This borrows the ideas of resource-driven growth and tropic response from the earlier research, but is neither an exact space-colonization implementation nor a physiological root model.

Continuous tube skins interpolate committed paths and the live tip, with a terrain-following centerline, gradual radius maturation, and a tapered elongation zone. The bottom profile is constrained above terrain for explicit visibility. Root forks use overlapping, blended-neck tube surfaces rather than a volumetric meshing/union solver. This removes cylinder seams but does not establish perfect anatomical junctions or guaranteed root–root nonintersection.

Exposing the entire root circumference above an asphalt road is an artistic constraint requested by the user, not a claim about natural root placement. Growth is accelerated; no biological growth rate is implied. Most established horizontal wood positions are immutable while secondary radial expansion raises center heights slightly to preserve surface clearance. The background trees remain bare and static; all current developmental animation is in the root network.

## Field-study controls, vehicle, and roadward tree limbs

The latest revision retains the surface-root model and adds inspection tools rather than race mechanics. A scaled growth clock is integrated in bounded fixed-step chunks, so a high rate does not silently lose time through the original per-update dt clamp. Root lateral-site spacing is adjustable only for future branch initiation; no existing points are repositioned by the control. A separate branch-rate multiplier can hold above-road growth independently. Pause leaves camera and vehicle integration running in real time.

The two foreground trees now initiate six low scaffold limbs. These extend incrementally from their tips toward the road with bounded steering and correlated directional variation. Delayed secondary shoots form at older, deposited sites. Radius depends on age, axial position and distance behind the tip. Shared-ring interpolated skins replace disconnected segment meshes. This is intentionally an artistic low-limb encroachment model: it is **not** a quantitative tree biomechanics, light-response, reaction-wood, or load-sag solver, nor is it an assertion that branches naturally grow rapidly down onto a road. Existing upper tree branches remain static and leafless.

The clearance-test vehicle uses a bicycle-like steering law with acceleration/drag/braking/reverse, an oriented chassis proxy and spatially indexed wood samples derived from the same live paths/radii as the renderers. Low roots affect approximate wheel-support heights; wood intruding above chassis clearance blocks translation. High branches above the roof do not block. Static rocks use conservative footprints. This is for visual clearance inspection, not crash/damage physics, root deformation, branch fracture, or calibrated off-road tyre mechanics. The panel reports material contact without scores, laps, countdowns or other game HUD elements.

Verification includes deterministic branch growth, fixed deposited positions, genuine roadward extension, tube bounds/finiteness, rate accumulation with independently held branches, effects of the branching control, forward/reverse/steering/braking, blocking low limbs and mature roots, clearing high limbs, and small-root wheel support. Browser coverage exercises the actual panel, WASD/QE camera input, independent arrow-key driving and follow mode, mobile pinch/touch driving, and standalone/offline loading.

## Oak-inspired architecture, raised roots, and vehicle test mode

The user explicitly requested crooked oak-like branches with gravity, root arches, more roadside trees and faster time control. This supersedes the earlier all-surface/no-arch constraint. Eight deterministic roadside oak sites now share trunk, growth and clearance positions. Each crown starts six broad scaffolds; delayed forks produce up to four branch orders. Seeded internode yaw/pitch targets and bounded curvature introduce irregular bends at more than one length scale rather than making each limb a nearly straight rod. Forks originate at actual deposited parent sites, using local tangents. Rest positions are persistent; world paths include a bounded cantilever-like downward deflection increasing with distance and age. Children inherit deflection at their attachment site. This is an oak-inspired graphics approximation, not an oak species calibration or a finite-element/load/reaction-wood solver. Generated irregular bark sections supplement the centerline bends.

Four inward primary roots now rise and descend over a smooth per-root arclength elevation envelope. Their horizontal positions still emerge from the original tip/resource/obstacle solver; the elevation envelope is an explicit artistic arch prescription, not a claim about natural exposed-root mechanics. Side roots blend down from a raised parent over an appropriate distance. The tube renderer and vehicle clearance evaluate the same center heights. Overhead root samples are excluded from wheel-support evaluation, preventing a car passing beneath an arch from jumping up onto it. Grounded mode remains available by setting arch height to zero before Restart.

Time scaling now spans 0.1–128× with presets and a +60-second step. Fixed substeps are preserved; settled roots skip unnecessary steering work while maintaining elapsed time and thickening. A dedicated test-drive button pauses growth and switches WASD/arrows to the vehicle with a heading-following chase camera, a touch-control toolbar and explicit Escape/Exit behavior. It is a clearance-inspection mode, not a return to game objectives or score HUDs.

### Seeded vertical arch variety and downward branch habits

Root elevation now varies in height, span, crest location, ascent/descent exponent and correlated vertical ripple. A separate seeded stream assigns these parameters without disturbing the accepted horizontal tip-steering/random branch schedule. Elevation remains a function of deposited arclength, not a time-varying oscillation. Default arches retain a broad central headroom envelope for the vehicle proxy; low user-selected arch heights intentionally reduce that allowance. A new regression drives the real TestVehicle/ClearanceField pair beneath 20 isolated generated arch paths across five seeds. It does not claim a guaranteed clear route through other limbs, side roots or rocks.

Most oak scaffolds keep the previous spreading habit. Each roadside tree now also initiates one roadward/downward sweeper, with additional seeded descending primaries and some downward side shoots. These have a negative pitch tendency and reduced upward tip recovery, rather than relying solely on gravity to make all branches uniformly droop. Evaluated ground reaction keeps the actual radius above the road; children inherit that displacement. Child-neck radius is bounded below the local parent radius so a grounded fork remains connected. This remains an artistic growth/contact approximation rather than biological calibration or full elastic collision physics.

## Random on-path germination

A separate seeded path-colonisation layer now schedules 14 spaced sites on the carriageway: nine saplings with root feet and five independent root clusters. Stratified longitudinal placement, random lateral offsets, minimum separation, stone-footprint rejection and a protected vehicle starting area keep planting dispersed and deterministic. Germination occurs at staggered model times, not on a repeating visual reveal/reset timer.

Saplings start as short tip-grown stems using the same continuous woody skin and growth machinery, with near-vertical trunk tropism, reduced stem sag, gradual thickening and later spreading forks. They do not appear as pre-grown meshes. Root feet reuse the surface tip solver in an independent bounded network, without secondary laterals to control cost. Original roadside growth and its random stream are unchanged. Growth speed/pause/stepping/restart govern germination and roots; the branch-rate multiplier governs sapling extension. Gravity and crinkle propagate to the new shoot model. Clearance samples are generated from actual live paths/radii, never from a full-size invisible future tree collider.

This remains an accelerated artistic road-overgrowth study, not a seed dispersal, germination physiology or road-cracking model. The on-path layer adds real obstacles and does not ensure a collision-free full-road route. Tests check seeded/dispersed placement across 60 seeds, progressive germination and trunk growth, fixed deposited positions, branch-rate/time integration, untouched original root randomness, bounded finite tube geometry, and vehicle collision with actual emerged wood.

### Correction: path sprouts are roots only

The user clarified that middle-of-path sprouts should look and grow like roots, not trees. Every path site now emits three to five irregular creeping, tapered primary roots. The sapling shoot model, its renderer and its clearance input have been removed from the application; only the eight established roadside oaks retain trunks/crowns. The same seeded site placement, staggered emergence schedule, growth-time controls and real root clearance checks remain. Tree-branch rate and form controls no longer affect path roots. Regressions explicitly check that all 14 sites are root-only, no shoot model or sapling collider exists, and mature root geometry stays low and above the ground. Earlier mixed sapling/root descriptions above record the superseded revision.

### Correction: middle-of-road roots must arch too

The latest request clarifies that root-only path sprouts must also rise into arches, not remain flat. Every default path site now initiates two or three elongated roots using the same seeded asymmetric elevation envelopes, ripples and broad headroom allowance as the existing roadside arches. Growth continues beyond each envelope's end so a mature root descends to the road rather than ending as an upright stalk. Extension speed and independent geometry budgets were adjusted for the longer roots. The existing Root arch height control applies on Restart to both roadside and path arches; 0 remains an explicit grounded override.

Path-specific steering bounds wandering relative to each initial bridge axis. This prevents the general surface solver's distant-Z boundary bias from folding a long path arch back into its own vehicle approach. Roots still grow incrementally and respond to the existing resources/stones; the roadside solver is unchanged. A regression drives the actual vehicle proxy through isolated completed path arches across three seeds. As with previous tests, that does not promise an unobstructed route through other overlapping roots, branches or rocks. Earlier low-profile/flat path-root descriptions are superseded by this request.

### Organic path-arch crookedness

Path-root arches now have separate seeded, nonuniform cubic fields for vertical lift, lateral heading and longitudinal swelling. Uneven knot spacing and varied local amplitude avoid a repeating sinusoidal or circular-hoop appearance. Four overlapping shape families produce broad crowns, off-centre shoulders, dipped crowns and uneven knees. Existing ascent/descent asymmetry is retained. A rounded maximum blends in central headroom without the previous hard maximum's clipped shelf. The growth solver deposits the lateral bends incrementally with bounded heading; vertical shape stays fixed in arclength. Cross-sectional roughness varies by root and the skin and clearance sample the same centerline/radius fields. This is artistic shape synthesis, not a calibrated botanical mechanics model. The established roadside crowns and root networks are unchanged.

New regressions cover seeded family/amplitude diversity, irregular knot spacing, finite interpolation, alternating deposited heading bends, fixed shapes after maturation, road-end continuity and broad central clearance. The existing drive-through tests for isolated path arches are retained.


### Correction: replace forced middle-root waveform with deposited 3D tip growth

The user rejected the previous crooked-envelope revision: it still read as a long sine wave. That approach is superseded for middle-path roots; `organic-arch.js` and its shape-family tests have been removed. `SpatialRoots` deposits actual xyz positions from integrated tip pitch/yaw, directional inertia, irregular internode drives, approximate unsupported load/gravity, a soft height tropism, local resource influence and stone steering. Terrain contact transitions the tip to grounded extension. One or occasionally two roots emerge per site, rather than radial paired hoops; sparse thin downward laterals remain root-only. There is no span/apex prescription, waveform, clearance envelope or post-growth vertical reshaping. This is artistic tip mechanics, not calibrated root biomechanics; raised roots are still an intentionally stylised user-requested feature.

New tests cover deterministic frame-independent integration, fixed deposited xyz, different ascent/turn/contact histories, grounded endpoints, thin attached laterals, finite rendered positions/normals/colors, bounded geometry and actual vehicle passage beneath tall specimens across three seeds. Lower exploratory roots intentionally need navigating around. The existing roadside model is unchanged. No new external sources were consulted for this revision; the earlier tropism/persistent-growth references inform the approximation, not quantitative calibration.

## Return to the retained growth studies

The user withdrew the Inverted Sea and asked to run/refine the other demos. Its implementation and obsolete tests have been removed rather than left as hidden production content. The retained root/oak/clearance application is the only bundled environment. No new biological model or realism claim is introduced in this pass; the established research-informed root/branch mechanics are preserved.

Refinements are presentation and runtime focused: three non-destructive inspection presets, in-place hash navigation with legacy-link fallback, responsive study controls, reduced-motion camera handling, and change-driven paused rendering with tolerances for camera/vehicle settling. These views share the live seed, growth clocks and colliders; none starts driving automatically or resurrects the historical racing interface. The server continues to serve one self-contained offline document under hash-based CSP. New regressions cover routing, view-copy isolation, heading-relative clearance framing, and removal of the sea import/UI; browser checks cover study switching without time/seed loss and mobile navigation alongside the existing growth/vehicle tests.

Validation outcome: 60 retained unit/model/geometry/server checks pass. Existing desktop/mobile growth, touch driving, drive-mode/Escape, local-file and strict-CSP/offline browser suites pass. Added study-navigation checks pass for non-destructive switching, legacy-link fallback with a single renderer, idle redraw cessation, reduced motion, mobile control spacing and local-file routing. A dynamic data-attribute/selector collision found in the first navigation check was corrected by separating the body's active-study metadata from button selectors. Visual review also corrected the clearance camera so the test vehicle remains in frame rather than being obscured by the controls. The served document is rebuilt without any marine module imports.

## White-preview investigation (3.0.1)

The reported external white screen could not be reproduced against the local server: Chromium rendered the forest, while an external preview-host navigation failed with `ERR_CONNECTION_CLOSED`. Thus the original cause remains unconfirmed. Added critical inline startup/recovery UI, first-render readiness, and WebGL context-loss pause/recovery; no changes to growth mechanics. Added an explicit embedded-preview server option with report-only CSP to avoid blocking host-injected scripts; ordinary startup remains strict. This is a compatibility mitigation, not proof CSP caused the report.

64 unit checks pass. Browser checks against the fresh port-3000 compatibility-mode server pass normal startup, WebGL loss/restoration, sandboxed iframe rendering, unavailable WebGL, JavaScript disabled, reload, and offline rendering. The external user's browser/proxy route still requires user confirmation. No additional biological research was needed for these runtime changes.

## Single active demo with on-demand navigation

Reviewed the existing shared-world routes and controls before changing navigation. Replaced the always-visible three-tab dock with one current-demo card and a native modal chooser. This is a UI refinement, not three new independent simulations: the accepted forest model remains shared and unchanged. Native dialog semantics provide modal keyboard focus/Escape behavior; scene keyboard commands are suppressed while the picker is open. Browser verification passes desktop/mobile switching, close/Escape focus restoration, shortcut isolation, seed/time preservation and standalone startup; mobile chooser screenshot reviewed. No external biological research was necessary for navigation-only work.

## Second environment: D-Day-inspired vehicle landing

Research before implementation: Britannica, *Omaha Beach* (https://www.britannica.com/place/Omaha-Beach), describes the broad tidal beach, western seawall, overlooking bluffs, cross-beach strongpoints, Sherman DD losses and five narrow exits/draws. Cross-checked obstacle/seawall descriptions against https://historynet.com/desperate-hours-on-omaha-beach-july-99-world-war-ii-feature/ and https://en.wikipedia.org/wiki/Omaha_Beach. These inform broad terrain layering, obstacles and concrete defensive silhouettes, not an exact map or historical equipment placement.

Design deviations explicitly requested for play: no people, vehicle-only landing, tanks act as moving ballistic cover, a seawall arrival checkpoint, intentionally slow bunker traverse/telegraphed bursts and fast light-vehicle escape. Compact distances, simplified Sherman-inspired cast turrets/hulls/suspension and unmanned gun mounts are artistic approximations, not calibrated armor/ballistics or an accurate June 1944 reenactment. No external textures/models; all assets are procedural and self-contained.

### Implementation and verification

Implemented Beachhead as a separate environment (`#dday`), with one renderer started per document. Forest viewpoints remain state-preserving; crossing between environments starts a fresh session. Procedural tracked tanks and empty half-tracks use material-batched static hardware and instanced animated track shoes; no downloaded asset licenses or external network requests are required. Beach defense references inform bunker embrasures, wall/wire, obstacles, shingle, craft and distant ships. Procedural wear/clouds/smoke/dust are visual approximations, not evidence of physical/historical accuracy.

Gameplay mechanics: fixed 60 Hz integration; bounded turret traverse (0.115 rad/s); prefire/burst/recovery cycle; barrel-aligned traces stopped by tank armor boxes; partial-cover HUD, accelerated manual escape, moving convoy, tank/hedgehog collisions and a deliberate flank at the end of cover assist. First tuning test killed the assisted vehicle early; reduced damage and corrected the final waypoint so the tank did not permanently block access to the wall. Default assisted run now reaches the checkpoint alive; flanks remain vulnerable. Checkpoint is current-session arrival, not cross-reload storage. Inspect mode holds combat. No personnel or multiplayer are simulated.

74 unit/server/model tests pass, including deterministic integration, capped aim, cover-versus-flank intersections, boost/brake, physical collision, full assisted checkpoint traversal and stopped combat at arrival. Browser tests pass UI transitions between the two separate demos (one renderer), briefing/start, driving/boost, pause/inspection, checkpoint/restart, mobile touch, direct local-file loading, forest regressions and network-disabled forest preview. Desktop/mobile captures were reviewed; a final portrait camera/thumb-control adjustment keeps the player's half-track out from behind the telemetry panel. These checks are not a claim of photorealism, benchmark performance or user acceptance.

Final checks after the portrait correction: beach desktop/mobile/local-file browser suite and startup/context-recovery suite pass. Added a direct lateral-escape regression: a boosted vehicle near the wall builds more than 0.09 rad of aim error against the bounded gun, confirming the gun does not instantly follow. All 74 unit tests pass. Latest portrait capture reviewed: the half-track is visible in the center gap between touch steering and speed/brake controls. The fresh self-contained build is served on port 5173.

## Beachhead fortification / maze revision — user image references

Before implementation, reviewed the two supplied miniature references: `6fc9c8e5d97f9751530127e3209cbca3.jpg` (modular zig-zag parapets, reinforced sloping wall faces, bunker gateways) and `611c692b230917b63ec707dcc041c304.jpg` (faceted armored bunker, deep wraparound firing slit, thick roof/collar, ribs, roof hatches and bolt plates). Use their architectural silhouette and modular layout as visual references only: do not embed the commercial photographs, branding, skull emblems or miniature people. The requested aircraft, maze and futuristic reference architecture explicitly make this a fictional, unmanned battle scenario, not an accurate D-Day reconstruction. Existing historical sources still inform the beach setting.

Plan: shared collision/render/nav layout for staggered maze barricades with wide convoy gaps; sculpted sand mounds; stronger multi-layer bunker silhouettes and conventional machine-gun details. Remove all persistent aim lines and full-distance beam tracers, replacing them with short moving ballistic streaks and delayed impacts. Add tank health, persistent colliding wrecks, bounded explosion effects, and telegraphed unmanned impact-aircraft attacks with fixed final dive targets that can be evaded. Preserve the forest demo, vehicle-only constraint, slow gun traverse, checkpoint and usable UI navigation.

### Fortified battlefield implementation / validation outcome

Built reference-informed faceted gun bunkers and modular parapets, plus secondary unoccupied pillboxes, sandbag walls, eight terrain-integrated mounds, debris, route stakes and three staggered maze rows with side returns. Shared `beach-layout.js` supplies the path, render positions and static colliders; convoy movement now winds left/right through open gates. The default assisted approach still reaches the wall alive in a deterministic run, with two other convoy tanks destroyed by aircraft en route.

Removed every persistent aim beam and replaced full-distance shot lines with finite-travel projectiles rendered as at-most-1.7-m streaks. Impacts and health damage occur on arrival; static barricades and tank/wreck hull boxes stop rounds. Wrecks remain cover and obstacles. Aircraft lock a ground target six seconds before impact; the target is not updated afterwards. The scenario is explicitly fictional/unmanned and not evidence that these reference bunkers or aircraft attacks occurred at Omaha.

Initial browser validation caught mixed indexed/non-indexed mesh batching errors that dropped faceted bunker panels. Normalized static geometries before batching and added a regression verifying both indexed boxes and non-indexed armor survive. Browser recheck has no JavaScript/shader/batching errors. Reviewed close-up bunker, full maze, aircraft and impact captures, plus mobile HUD; softened explosion visuals and rounded sandbags after visual review. Effects pools, projectile lifetimes and material restoration on restart are bounded/tested.

87 unit/model/server checks pass. Fortified-field browser checks pass five bunker assets, aircraft visibility/committed warning, short tracer geometry/no aim lines, simulated aircraft/tank destruction, burning wrecks and reset. Existing separate-demo desktop/mobile/local-file checks and forest desktop/mobile/local-file study regressions pass. Final startup/context-recovery and offline preview checks also pass against the rebuilt server on port 5173. These checks are not user visual acceptance or a photorealism/performance claim.

## User correction: barricade silhouette rejected; campaign scale and checkpoints

The user explicitly rejected the repeated block barricades as unlike the supplied references, and the small battlefield/single endpoint. Re-examined the references: their defining feature is a connected defensive wall with a wide inclined outer glacis, thin coping, recessed paneled inner face and an open rear fighting passage, with angled elbows joining bunker modules—not tapered fence teeth. Replace the previous module geometry rather than just add detail to it.

New scope: approximately 1.2 km of playable advance across a ~400 m wide battlefield, six ordered checkpoint sectors with recovery/resupply and in-session retry, distinct connected zig-zag defense runs, and long winding vehicle approaches. Vehicle/model scale stays unchanged; this is not a stretched camera or enlarged tank trick. Keep conventional ballistic tracers, unmanned aircraft, destructible tanks, original forest routing and no personnel. Research basis is the already supplied photographs and recorded sources; no new historical-authenticity claims.

### Long campaign outcome

Replaced the rejected tapered-block panel system with an extruded continuous U-profile: inclined outer glacis, vertical recessed inner face, fighting passage and low rear wall. Length is not tapered; long walls connect via angled segments and low elbow landings. Flush plates, slender reinforcement strips, coping and inset interior panels preserve the reference's architectural mass without its branding/figures. Reviewed both front and rear captures; this is a structural silhouette change, not added decoration on the old fence.

Expanded the playable advance to 1,205 m from start to finish, bounded laterally to 400 m, with six sectors and ordered checkpoints. Intermediate gateways have real passable openings and are captured beyond their walls; only the final wall ends combat. Added in-session rally/retry, convoy repair/replacement, preserved recent wrecks, next-checkpoint distance, whole-campaign progress, checkpoint inspection buttons and a full map. Geometry/model scales are unchanged. Ground and sea continue beyond the operational strip. Static sector geometry is batched and distance-cullable to bound routine scene cost.

The first full-route simulation exposed a last-sector issue: final-flank assist began while the player was still in the last barrier gate. Moved that maneuver beyond the last defensive row, then verified the whole operation completes alive in checkpoint order. Recorded unit checks also verify route widths, oriented collider/render alignment, checkpoint retry/resupply and continuous-wall geometry. Technical checks are not visual acceptance; the user still judges likeness and scale.

Final validation for 3.3.0: 95 unit/model/server tests pass. Long-campaign browser tests pass all-sector map/inspection controls, six progress markers, checkpoint recovery after disablement, final completion and clean reset. Desktop/mobile/local-file control/navigation, retained forest studies, startup/context recovery and offline preview regressions pass. After final central anchor fittings and horizon texture-density refinements, a fresh port-5173 browser check again renders the reference-profile walls without JavaScript/shader/batching errors; reviewed the final close-up. Sector batching reduced the measured start-sector draw calls from 605 to 217 before the final minor fittings (diagnostic only, not a device frame-rate guarantee). The default full assisted run takes about 236 model seconds and secures checkpoints [1,2,3,4,5,6] in order.
