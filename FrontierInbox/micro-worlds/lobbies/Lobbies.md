Lobbies Patch Notes (20 Micro-Levels)
* Repository / project: Project Autospace — https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier
* Scope: Redo all 20 lobbies (including upgrading the existing cyclorama and forest scenes plus the remaining simple lobbies) to cinematic quality. Reference images define the scene/environment only (ignore the specific cars shown).
* Existing hero vehicle: Use the Controlled Integrator (current vehicle already used in the lobby).
* Required file formats (SolidArc / Frontier native + backups):
   * Save props in .GeometrySpace (Two-Tier Hybrid TOML + 64B-aligned binary, Engine/Codecs/GeometryCodec.h) and/or unified .solidarc containers (Engine/Codecs/SolidArcContainerCodec.h).
   * Save each lobby micro-level as .WorldSpace / TOML manifest (SpaceContainerCodec.h / RegionManifestToml.h).
   * Also export .gltf + .glb copies alongside the native files as backup.
   * Do not reuse the old props — build new cinematic-grade props in SolidArc.
* Systems to reuse vs. add (do not duplicate existing systems):
   * Reuse: Existing vegetation system (for forest, moss, and organic staging), sun, clouds, and particle system.
   * God rays (check first, add if missing): Check whether god rays / volumetric scattering already exists in the engine. If it does not, implement it as a unified volumetric scattering shader pass (.slang compute/fullscreen pass or froxel volumetric fog reading the depth buffer and existing sun/spotlight shadow maps) tying god rays, fog, and fog lights together. Do not use screen-space radial blur (cinematic quality required).
   * Every lobby needs its own new lighting set and camera set.
* Scene references uploaded in this folder (10 images):
   * ref-lobby-studio-cyclorama.jpg — Curved seamless cyclorama backdrop, large suspended rectangular overhead softbox, reflective tiled dark floor, cinema camera on tripod, barn-door spots, umbrella reflector, floor flags.
   * lobby-02-concrete-cyclorama-studio.jpg — Wide concrete-walled cyclorama studio, large suspended overhead softbox, foreground tripod, Fresnel lights on stands, studio table.
   * lobby-03-forest-stage-godrays-moss.jpg — Dark soundstage framing a sunlit forest backdrop with volumetric god rays, mossy foreground floor with fallen log, overhead softbox, and flanking studio lights.
   * lobby-04-dark-garage-window-godrays.jpg — Moody dark garage with angled segmented overhead softbox, high side shutter windows casting sharp volumetric god rays through haze, minimal wheel stand/jack.
   * lobby-05-pit-garage-open-track.jpg — Open motorsport pit garage facing a sunlit grandstand/track, wet reflective concrete floor, air jack/hose cart, stacked tires, spare wheel rack, ducts, roll-up shutter door.
   * lobby-06-dark-truss-hall-spotlights.jpg — Dark exhibition hall with black ceiling truss, angled directional spotlights casting hazy cones, wall exhaust fans, dark matte concrete stage.
   * lobby-07-rooftop-stone-terrace-sky.jpg — Minimalist stone-tiled rooftop terrace with glass balustrade, open clear sky gradient, distant horizon haze, crisp directional sun shadow.
   * lobby-08-concrete-gallery-skylight.jpg — Minimalist architectural concrete gallery with clerestory skylight slot casting a sharp diagonal sunbeam onto a dark reflective stone floor.
   * lobby-09-white-studio-moss-zen.jpg — Bright seamless white studio with suspended grid softbox over a sculpted green moss mound and raked Zen sand rings with stones.
   * lobby-10-mirror-monoliths-dusk-water.jpg — Dusk open water reflection plane with tall vertical mirror monoliths reflecting sky, clouds, and vehicle from multiple angles.