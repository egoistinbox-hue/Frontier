# HSV-09 LEVIATHAN — Serpent Mecha Design Studio

Interactive engineering dossier + real-time 3D design review for the **HSV-09 “LEVIATHAN”**,
a Herald-class littoral siege serpent (autonomous, articulated spine, hydraulic nervous system).
Built from the reference artwork of a biomechanical siege serpent rearing over a foundered hull.

## What’s inside

- **Live 3D model** (Three.js): 44 articulated vertebrae, dorsal armour ribs, bolted side plates,
  hazard-chevron LRUs, swept shoulder blades, mine-plough tail fluke.
- **Realistic hydraulics**: crossed X-frame flank tendon rams (span 6 vertebrae, constant-length
  barrel + sliding rod through brass collars), jaw actuator rams, AKS seeker neck rams —
  every piston reads spherical joint anchors each frame and telescopes as the spine articulates.
- **Articulated heads**: primary turbine-optic skull (spinning iris, jaw gripper with carbide fangs)
  + two independently swaying AKS seeker heads.
- **Animation**: travelling-gait undulation (freezable), sway amplitude, jaw cycle, neck sway,
  turbine spin, glow pulse, water-entry wake.
- **Storm environment**: animated vertex-wave ocean, rain streaks, lightning key-light flashes,
  rocks and a derelict mast, exponential fog.
- **Engineering dossier UI**: design overview, hydraulic circuit schematic + live telemetry
  (lift rams / neck tendons / jaw loop / gripper pressure / measured stroke), gripper & fixture
  specs with fastener BOM, armour layer stack, exploded view (all plates, crest, eye stack,
  jaw, flukes separate along service axes), X-ray armour mode, wireframe, camera presets.

## Run

```bash
npm install
npm run dev     # http://localhost:5173
```

or production build: `npm run build && npm run preview`

## Controls

Drag to orbit · scroll to zoom · right-drag to pan.
RENDER & MOTION tab: camera presets (HERO / PROFILE / TOP / HEAD / SWELL LEVEL / WAKE QUARTER),
exploded-view slider, gait rate, sway amplitude, labels, X-ray, wireframe, rain, slow orbit, freeze gait.

## Engineering notes

- **Primary rail** 380–420 bar phosphate-ester · 8× 10 L N₂ accumulators · 6 µm duplex filtration.
- **Secondary rail** 210 bar (jaw / gripper). Fail-frozen joint brakes on fluid loss.
- **Gripper** HYDREX-9 mandible, 38 t clamp, self-locking worm drive, Ø30 heim joints, clevis
  brackets (42CrMo4 nitrided), Nord-Lock wedge pairs on all M16/M24 Ti fasteners.
- **Structure** NERA frontal array → TiB₂ lattice → Ti honeycomb → spall liner → HY-130 hull.
  Spine: Ti-6Al-4V forged vertebrae over a 240 mm CFRP torsion backbone.

Fastener and hardware BOM with quantities is in the GRIPPERS & FIXTURES tab.
