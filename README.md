# Spotted Hyena — interactive 3D specimen

A female spotted hyena (*Crocuta crocuta*) sculpted entirely in code and rendered in
real time with physically based lighting, a procedural coat and baked ambient occlusion.

![hero](docs/hero.png)

## What this is

There was no sculpting or photogrammetry involved: the animal is a **signed distance
field** built from anatomical primitives (torso barrel, withers, deep brisket, heavy
neck, broad cranium, long slender legs), polygonised with **surface nets**, Taubin-smoothed,
then detailed with fur-scale displacement, eyes, cupped ears, nose pad, claws and whiskers.
The coat — spots, dorsal mane, dark points, hair flow — is generated in the fragment
shader, and a hemisphere-ray ambient occlusion pass is baked per vertex at build time.

- `1.6 m` nose to tail base · `0.80 m` at the shoulder · the proportions of an adult female
- `~650k` triangles, `~16 MB` binary asset, loads in a second or two
- Interactive: orbit/zoom, preset views, coat toggles, wireframe, turntable

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static build in dist/
```

## How it is made

| Step | File | Notes |
| --- | --- | --- |
| Anatomy | `src/hyena/body.js`, `src/hyena/head.js` | distance-field primitives placed by hand from reference photos |
| Sculpt → mesh | `src/geom/field.js`, `src/geom/surfacenets.js` | bucketed field sampler, surface nets, Taubin smoothing |
| Detail | `src/hyena/model.js` | fur-scale displacement, eyeballs, eyelids, ears, nose, claws, whiskers |
| AO + packaging | `tools/bake.mjs` | hemisphere AO, smoothed over the mesh, written to `public/hyena.bin` |
| Real-time look | `src/shaders/coat.js`, `src/env.js`, `src/main.js` | procedural coat, savanna PMREM environment, shadows, filmic tone mapping |

Rebake the asset after changing the sculpt:

```bash
STEP=0.0032 npm run bake
```

## Offline renderer

`tools/render_beauty.mjs` reproduces the coat, AO and lighting in plain JavaScript and
writes PNGs, so the sculpt can be inspected without a browser (this is how the images
in `docs/` were produced).

```bash
W=1600 H=1000 node tools/render_beauty.mjs '[["hero",2.02,0.12,2.35]]'
```

![head](docs/head.png)

## Controls

Drag to orbit, scroll to zoom, right-drag to pan. `1`–`5` snap to preset views, `space`
toggles the turntable. Bottom bar toggles the coat pattern, fur normal, sun shadow,
turntable and wireframe.
