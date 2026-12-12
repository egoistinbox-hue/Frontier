# Frontier — Remaining Ideas & Next Levels Roadmap

A structured engineering and design backlog covering the remaining creatures, arena hazards, and level phases queued for implementation.

---

## 1. Giant Stag Beetle
**Biome / Role:** Heavy forest / rocky canyon armored boss hazard capable of wrestling, flipping, and tossing player vehicles.

- **Anatomy & Rig:**
  - Colossal chitinous pronotum + segmented abdomen with articulated split **elytra (armored wing cases)** and translucent folded hindwings underneath.
  - Oversized **antler-like serrated mandibles (pincers)** on dual hydraulic/organic jaw pivots capable of wide clamping, scooping, and upward catapult flips.
  - Six articulated spiked legs with grounded inverse-kinematics gait and heavy footstep dust impacts.
- **Core Behaviors:**
  - **`TERRITORIAL_CHARGE`**: Lowers head & mandibles like a bulldozer, rushing head-on down the road to scoop vehicles underneath its horns.
  - **`MANDIBLE_CLAMP_AND_FLIP`**: Clamps a vehicle between its giant serrated jaws, lifts it skyward, and hurls it across the track (or slams it sideways into obstacles).
  - **`ELYTRA_BUZZ_LEAP`**: Cracks open its armored wing cases with a loud buzzing telegraph, spreads hindwings, and performs a short heavy aerial hop to drop ahead of speeding players and cut off the route.
- **Player Counterplay:** Slip under the open mandibles during a charge or bait a horn-slam into boulders/trees to briefly stun the beetle.

---

## 2. Antlion Pit (Collapsing Funnel Sand Trap)
**Biome / Role:** Desert hazard zone — a massive conical sand crater that drags vehicles inward toward a buried ambush predator.

- **Terrain & Funnel Physics:**
  - Dynamic **steep conical sand funnel** (`30–45 m` diameter) with continuously cascading loose sand grains pulling vehicles radially down-slope toward the central pit mouth.
  - Traction loss & inward slip force scale nonlinearly with depth: vehicles that slow down or steer straight across the rim slide inexorably toward the center unless they keep high tangential wall-riding speed or boost out along the slope contour.
- **Predator Mechanics (Buried Giant Antlion):**
  - Mostly concealed beneath the pit bottom with **giant sickle-shaped mandibles** protruding slightly and pulsing sand tremors.
  - **`SAND_SPRAY_KNOCKBACK`**: Flicks high-velocity volcanic/desert sand jets upward at vehicles trying to climb the crater rim, knocking them off-line back into the slide zone.
  - **`PIT_SNAP_AMBUSH`**: When a vehicle nears the bottom third of the funnel, the antlion lunges upward, clamping the chassis to pull it down into the pit unless the player boosts free.
- **Player Counterplay:** Maintain high rim-banking speed (wall-of-death curve around the upper lip), dodge sand-flick telegraphs, and exit cleanly at the tangent.

---

## 3. Giant Armadillo That Rolls
**Biome / Role:** Badlands / desert canyon kinetic bowling hazard — transforms between an armored digging quadruped and an unstoppable spinning sphere.

- **Anatomy & Morph Rig:**
  - Segmented overlapping **hinged dorsal armor bands** (9–11 articulated carapace plates) over head shield, clawed burrowing forelegs, and armored tail.
  - Smooth continuous **`curlFactor` (`0.0 → 1.0`)** morph folding head, legs, and tail snugly inward while wrapping the segmented carapace bands into a tight, heavy armored boulder sphere.
- **Core Behaviors:**
  - **`PROWL_AND_TELEGRAPH`**: Trots across the canyon, spots speeding vehicles, digs its hind claws in, and curls tightly into a locked armored ball with a dust-ring spin-up telegraph.
  - **`HIGH_SPEED_ROLL_BARRAGE`**: Launches down slopes and across roads at high angular velocity (`spinning boulder physics`), bouncing off canyon walls, smashing loose cover, and sending vehicles flying on impact.
  - **`UNFURL_AND_REPOSITION`**: Brakes with a skid plume of dust, uncurls back onto its clawed feet, turns toward the convoy, and re-curls for another bowling pass (can also run in packs of 2–4 rolling armadillos crisscrossing a canyon!).
- **Player Counterplay:** Read the bounce trajectory off canyon walls and thread the moving gap between rolling paths.

---

## 4. D-Day Impenetrable Fortress — Phase 2 (Full Playable Level)
Builds directly on the completed **Batch 1 Flat Procedural Assets (`Experimental/DDayAssetsStudio/`, `:8096`)**:

- **Multi-Stage Playable Progression:**
  1. **Sky-Drop Insertion:** Drop from the transport plane, nose-dive under vehicle engine acceleration, time parachute deployment (`[P]`) to unlock directional guide-rockets, glide to a safe landing zone under coastal AA fire, and auto-pack the chute back into the rear boot on touchdown.
  2. **Amphibious Gunship Beach Landing & River Crossing:** Drive vehicles onto the gunship PTO wheel-roller cradle so each player's vehicle engine powers & steers their gunship through surf/minefields and later across fortified inland rivers, while firing bow & sponson guns.
  3. **AI Breaching Tank Assault & Breach Push:** Escort and weave around non-player AI breaching tanks charging the seeded impenetrable coastal seawall & bastion fortress; once tanks blast open wall breaches, sprint through the rubble gaps into the zig-zag armored trenches and covered tunnel bunkers.
- **Additional Asset Batches:** Swap in user's detailed tank models when supplied, expand seeded coastal fortress biomes, add coastal artillery shell-impact telegraphs and multi-route river-crossing objectives.

---

## 5. Bison / Buffalo Stampede Field *(Explicitly Deferred Until Requested)*
- Held on standby per user direction — do not start until explicitly requested.
- Planned design: Organic, non-linear herd stampede across open plains with dust clouds, terrain-following herd waves, and dynamic gap-weaving rather than fixed linear lanes.
