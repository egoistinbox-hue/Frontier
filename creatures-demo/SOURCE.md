# Source / provenance — creatures demo

This folder is a verbatim clone (imported 2026-12-23) of the creature
demo that was **not** on `main`. It lives on a side branch of this same
repository:

| | |
|---|---|
| Repository | `egoistinbox-hue/Frontier` |
| Source branch | `arena/de6259e9-frontier` |
| Source commit | `56247e827047724a85b6e0957fcc96be939569d7` — *“R57: strengthen body/head coordination and refine underside flap paint”* (2026-12-16) |
| Imported into | `arena/2ad81c42-frontier`, as `creatures-demo/` (no branch switch; the demo's own `README.md`, `index.html`, `package.json` are kept at this folder's root so its internal paths are unchanged) |
| Files | 93 files, ~12 MB, taken from `git archive FETCH_HEAD` of the commit above |

`de6259e9` is the latest of the chain: it is 4 commits ahead of
`arena/d647be0d-frontier` (`b1c8c68`, *“Motion Lab R53: scorpion, crab,
eagle, T. rex, leviathan, viper, sharks, mosquito, hippo”*) and adds the
bison rig/viewer. The other repo under the account,
`egoistinbox-hue/Dunes`, contains no creature demo.

## The dinosaur — rigged and animated

- `trex.json` (822 KB) — exported T. rex geometry
- `Trex-final-spiked.blend` (592 KB) — web-ready Blender file in the demo
- `rex.js` — joint solving / pose loop (`Idle`, `Walk`, …)
- `rexMotion.js` — `walk` / `sprint` phase poses, `footPose()`, `actionPose()` (call / bite / jaw)
- `index.html` — launcher entry `?rex` → “01 / TYRANNOSAURUS — T. rex”

The same demo also contains the other rigged/animated creatures:
`bisonRig.js` / `bisonMotion.js` / `bison.js` (American bison),
`sharks/SharkRigAndSwim.js`, `mosquito/MosquitoRigAndFlight.js`,
`eagle.js`, `crab.js`, `leviathan/`, `snake.js`, `viperSkin.js`.

## Google Drive — the source `.blend` files

The full-size Blender sources are **not** in Git; they are in the
owner's My Drive root (`egoist.inbox@gmail.com`). The T. rex source:

| File | Drive ID | Size | Modified | MD5 |
|---|---|---|---|---|
| `Trex12.blend` | `1m5WiOF6j_tvq-oKU665wHkh0eo1j7mHR` | 64,061,484 bytes | 2026-12-15 19:50 UTC | `697452d872771698245ca751137f417a` |
| `Trex12.blend1` (Blender backup) | `1qIRQbCW-ZYornueqrpC13k3ES5iKjyR3` | 65,469,012 bytes | 2026-12-15 19:58 UTC | `0af121f15c434d77f84011d52a7058b6` |

View: <https://drive.google.com/file/d/1m5WiOF6j_tvq-oKU665wHkh0eo1j7mHR/view>
Direct: `https://drive.google.com/uc?id=1m5WiOF6j_tvq-oKU665wHkh0eo1j7mHR&export=download`

These 64 MB binaries were deliberately **not** vendored into Git
(they duplicate the 592 KB `Trex-final-spiked.blend` already in the
demo, and would bloat every clone); the demo runs without Drive access.
Other Drive `.blend` sources in the same root: `Bison.blend`
(`1rm05Up4_ktdzG1S5lxP85nwM50xwoC4-`, already cited in this demo's
`README.md`), `Dragon.blend`, `Eagle.blend`, `PufferFish.blend`,
`Mosquito.blend`, `Shark 1.blend`, `Crab Bot.blend`, `Scorpion Bot.blend`,
`Titan 1.blend`, `Titan 2.blend`, `Boat.blend`, `Auto Truck.blend`.

## Run / verify

```sh
cd creatures-demo
npm install
npm start          # http://localhost:4173/  (?rex = T. rex, ?bison = bison)
npm test           # 20/20 pass (needs `three` installed)
```
