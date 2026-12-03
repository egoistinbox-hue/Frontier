# Frontier

Frontier OS is an in-car interface concept shown as four self-contained pages. They share one core
(data model, UI kernel, apps, games, effects) and one 3D vehicle stage, and differ only in theme and vehicle.

| Page | Theme | Vehicle | Open |
| --- | --- | --- | --- |
| `aurelia.html` | Aurelia, dark studio with gold details | Frontier Saloon | `aurelia.html` |
| `terra.html` | Terra, warm light surfaces | Frontier Utility (SUV) | `terra.html` |
| `pulse.html` | Pulse, neon on near-black | Frontier Compact (hatch) | `pulse.html` |
| `egoist.html` | Egoist, the car page: finish, motion, specification | Egoist | `egoist.html` |

There is no build step and no server: open a page from disk in a current browser. Everything it needs
(three.js, Font Awesome, fonts, vehicle meshes) is in the repository.

Optional query parameters: `?app=vehicle|nav|messages|feed|store|games` opens an app directly,
`?sub=<tab>` selects a tab inside it, and `?fixed` turns off the automatic render-quality scaling.

## What is in a page

- **Home**: clock, media, vehicle status, navigation, messages, feed, store, games and quick controls, with the vehicle live behind them.
- **Vehicle**: drive, style, status, update and digital twin tabs. The twin has studio, x-ray, airflow and exploded views and seven camera presets.
- **Navigation**: a 12 x 9 street grid with search, saved places, routing and live guidance.
- **Messages**: conversations, threads, quick replies and a composer.
- **Feed**: a magazine with issues, category filters, an article reader and reference boards.
- **Play Store**: categories, search, install and update flows, app sheets.
- **Game Centre**: Apex Drift, Gridlock and Orbit Dash, with leaderboards and achievements.
- **Controls, notifications, voice and driver profile** open as panels from the status bar and dock.

The Egoist page has the same vehicle stage with its own layout: paint, accent and wheel finishes, a motion
tab (lights, steering, ride height, road speed, scan), a specification tab measured from the asset, camera
presets and the studio / x-ray / airflow / exploded modes.

## Layout

```
aurelia.html  terra.html  pulse.html  egoist.html   page shells
os/frontier-vehicle.js     vehicle stage and viewer (three.js)
os/core/data.js            data model and state
os/core/ui.js              UI kernel: components, router, status bar, dock, panels
os/core/apps.js            app renderers and handlers
os/core/games.js           the three games
os/egoist.js               the Egoist page renderer
os/fx.js                   2D canvas effects
os/themes/*.css            base structure and the four themes
assets/vehicles/           vehicle meshes (FRV1, zlib + base64) with metadata
assets/fonts/              web fonts
assets/feed/               feed artwork
assets/reference/          reference board images
vendor/                    three.js bundle and Font Awesome
tools/vehicles/            the pipeline that produced assets/vehicles
docs/reference/            source documents for the interface work
```

## Regenerating the vehicles

The scripts in `tools/vehicles` read the source models in `tools/vehicles/source` and write
`assets/vehicles`. They need Python 3 with `numpy`, `scipy`, `Pillow` and `zstandard`. Run them from
`tools/vehicles`:

```
python3 extract_egoist.py     # part and material map from Egoist.blend / Egoist.solidarc
python3 export_egoist.py      # Egoist mesh
python3 export_control.py     # control vehicle mesh
python3 make_generic.py       # saloon, SUV and hatch
```

`tools/vehicles/build` holds intermediates and is not tracked.

## Known limits

- The saloon, SUV and hatch are generated from a parametric loft, so their tail lamps and rear bumper read as jagged strips in the rear view.
- The Egoist mesh has no separate brake-caliper geometry, so the caliper colour has nothing to paint.
- Headless software rendering manages only a few frames per second, so transitions look slower there than on a GPU.
