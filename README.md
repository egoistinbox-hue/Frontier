# Frontier / Motion Lab

A browser-based creature and robot animation viewer built with Three.js.

## Run

```sh
npm install
npm start
```

Open `http://localhost:4173/` for the launcher, or `http://localhost:4173/?bison` for the American bison. The server binds to `0.0.0.0`; set `PORT` to change the default port. Run `npm test` for the motion and rig tests.

## American bison

- **Idle, Walk, Trot, Gallop, Graze, Charge:** reference-informed procedural gait, weight transfer, head/ear/tail motion and hoof contact.
- **Drive:** W / ↑ forward, S / ↓ reverse, A / ← and D / → steer, Shift to gallop.
- **Viewer:** Side, Perspective, Front and Rear cameras; drag to orbit, scroll to zoom, Space to pause, and use the timeline or 0.25× / 0.5× / 1× speed control to inspect motion. The Reference button opens the local Muybridge plate.

The bison geometry and its packed color, normal and ORM textures were extracted from the Google Drive Blender file [`Bison.blend`](https://drive.google.com/file/d/1rm05Up4_ktdzG1S5lxP85nwM50xwoC4-/view?usp=drivesdk). The file contained no armature or animation; a custom 28-bone rig and hand-painted anatomical skin weights are maintained locally. The front hooves, elbows and rear hocks are aligned to the mesh, and a small rest-pose correction removes the source mesh’s outward hind-leg flare. IK runs in parent space so hoof contact survives body movement. The hind pair and fore pair are staggered in a transverse gallop with two suspension windows; Drive locks planted hooves in world space and steers the head, chest and pelvis along an arc. Eight relative shoulder, haunch, hock and spine shape keys are driven by leg flex and stance loading, with matching normal deltas to avoid faceted shading. The Weights button displays the baked influence map. The browser uses a 65,000-triangle optimized mesh and does not require Drive access at runtime. The alternate Drive `Bison.zip` is COLLADA XML, with no UVs, textures, controllers or animations; it is not used. The editable paint brushes live in `bisonPaint.js`; `npm run weights:bison` bakes them to `bison.weights` for the browser.

To regenerate the browser mesh from the original Blender file (Python dependencies: `blender-asset-tracer`, `numpy`, `zstandard`; Node dependencies are installed above):

```sh
python tools/bison_asset.py /path/to/Bison.blend .arena/bison
npm run asset:bison
npm run weights:bison
# The extractor also writes color.jpg, normalgl.jpg and orm.jpg to .arena/bison.
```

Animation references: [Muybridge, *Animal Locomotion*, Plate 700 (1887), Boston Public Library / Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Muybridge_Buffalo_galloping.gif) (public domain); [The Nature Institute: American Bison](https://www.natureinstitute.org/in-context-45/craig-holdrege/american-bison); [Texas Tech: *Bos bison*](https://www.depts.ttu.edu/nsrl/mammals-of-texas-online-edition/Accounts_Artiodactyla/Bos_bison.php). The embedded plate is stored as `bison-reference.jpg`.
