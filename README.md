# Frontier — a library of living fish

An interactive library of **18 real fish species**, each of which is **generated from its own
morphology** and animated with a swimming solver built for its body type. No sprite sheets, no
looped video: every fish is a rig you can watch swim, turn, hover and blink.

```
npm install
npm run dev        # http://localhost:5173
```

## What it is

Open the page and you drop into a live tank. The rail on the left is the library — every specimen
is listed with its scientific name and a thumbnail drawn by the same engine. Pick one to read about
it, then **Add to tank** to release that species into the water. Both the tank and the rail are
live: the fish you add swims with the same rig as the ones already there.

Four habitats (**River / Reef / Pond / Open ocean**) change the water, the light and the residents.
Tap the water and the fish scatter.

## The species

| Freshwater | Reef | Open ocean |
| --- | --- | --- |
| Common Carp, Koi (kohaku / sanke / showa), Nile Tilapia, Yellow Perch, Atlantic Salmon, Rainbow Trout, Northern Pike, Neon Tetra, Siamese Fighting Fish | Ocellaris Clownfish, Emperor Angelfish, Moorish Idol, Blue Tang, Yellow Tang, Red Lionfish, Mandarinfish, Spotted Puffer | Atlantic Bluefin Tuna, Mahi-mahi, Swordfish, Whale Shark, Great White Shark |

## How a fish is made

Nothing is traced from a photo. Each species is a compact data record — body profile, fin
placement and ray counts, markings, palette and swim style — and everything else is derived:

```
src/data/species.js      the library: profiles in body lengths (snout = 0.5 → tail = −0.5)
src/renderer/morph.js    monotone-cubic body profile → spine → silhouette; the deform() solver
src/renderer/fins.js     fin geometry (median, caudal, pectoral, pelvic) with ray flutter
src/renderer/paint.js    marking shader: scales, bars, koi patches, mottling, iridescence
src/renderer/fish.js     the compositor: far fins → body → near fins → face
src/sim/fish.js          behaviour: heading inertia, depth bands, schooling, startle, tail beat
src/sim/tank.js          water, light shafts, caustics, drifting plankton, rocks and weeds
```

**The swim solver.** Real fish drive themselves with a wave of bending that travels from head to
tail, growing in amplitude toward the tail. `lateral()` in `morph.js` is exactly that:

```
y(u) = amp · envelope(u) · sin(phase − k·u) + C · bend(u)
```

`envelope` keeps the head steady and lets the tail whip; `C` is the extra bend a turning fish
carries through its body. The whole silhouette is rebuilt from that curve every frame, so the body
foreshortens where it bends instead of stretching like rubber. Style changes the parameters: a tuna
swims *thunniform* (stiff body, small amplitude, narrow tail-beat band, the lunate tail doing the
work) while a puffer or a lionfish barely undulates and sculls with its pectorals instead.

**The fins** are built from their attachment line plus leading and trailing edges, with a travelling
flutter along the rays. The tail's own rotation *lags* the body's beat, and the pectoral blades turn
edge-on twice per stroke.

**The markings** are a layered shader clipped to the silhouette: overlapping scale arcs with a
highlight lip, bars, bands, koi patch clusters, pike blotches, the trout's rose stripe, the neon
tetra's two glowing stripes, the mandarinfish's mandala rings, the whale shark's checkerboard.

**Performance.** Scale and stipple fields are painted once per species into an offscreen bitmap;
at runtime that bitmap is sliced and sheared into the deformed body (26 slices), which takes the
body from ~23 ms to well under 1 ms per fish. Everything else is vector work on top.

## Development tools

The renderer is canvas-agnostic, so the same code draws in the browser and in Node for design
review:

```
node tools/sheet.mjs            # contact sheet of every species → preview/sheet.png
node tools/one.mjs <id>         # one species, large
node tools/motion.mjs <id>      # stroke-cycle montage + travelling-wave table
node tools/scene.mjs reef       # full tank composite (reef | river | pond | deep)
node tools/smoke.mjs            # boots the real app in jsdom and reports runtime errors
node tools/perf.mjs             # frame-time measurement for a full tank
node tools/motion.mjs tuna      # stroke-cycle montage for any species
```

`tools/` and `preview/` are development only and are not part of the built site.

## Notes

Proportions, fin counts and markings follow the real animals as closely as a parameter set allows.
It is an illustration of morphology — please don't use it as a field guide.
