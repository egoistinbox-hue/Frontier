// Generated from MarinePortraitLaunch.cpp and WaterPortraitTracer.cpp: the same plantings, water and cameras as the C++ proof renders.

export type Triple = [number, number, number];

export interface Planting {
  token: string;
  count: number;
  inner: number;
  outer: number;
  scale: number;
  current: number;
}

export interface Habitat {
  id: string;
  name: string;
  text: string;
  zone: number;
  ground: number;
  span: number;
  reach: number;
  relief: number;
  focus: Triple;
  outward: Triple;
  distance: number;
  fov: number;
  exposure: number;
  shafts: number;
  sun: Triple;
  boulders: number;
  boulderRadius: number;
  plantings: Planting[];
}

export interface WaterReading {
  zenith: Triple;
  level: Triple;
  depths: Triple;
  extinction: Triple;
  sunlight: Triple;
  shafts: number;
}

export const ZONE_NAMES = ["Between the tides", "Open rocky seabed", "Warm lagoon", "Seagrass plain", "Estuary and salt marsh", "Adrift in the open ocean"];
export const GROUND_NAMES = ["Rock", "Sand", "Mud", "None, it drifts"];

/** Indexed by zone. */
export const WATERS: WaterReading[] = [
  {
    "zenith": [
      0.3,
      0.66,
      0.62
    ],
    "level": [
      0.045,
      0.22,
      0.24
    ],
    "depths": [
      0.012,
      0.05,
      0.058
    ],
    "extinction": [
      0.26,
      0.11,
      0.1
    ],
    "sunlight": [
      4.5,
      4.0,
      3.2
    ],
    "shafts": 0.35
  },
  {
    "zenith": [
      0.15,
      0.5,
      0.44
    ],
    "level": [
      0.018,
      0.125,
      0.14
    ],
    "depths": [
      0.004,
      0.024,
      0.032
    ],
    "extinction": [
      0.34,
      0.12,
      0.12
    ],
    "sunlight": [
      4.3,
      3.8,
      2.8
    ],
    "shafts": 0.65
  },
  {
    "zenith": [
      0.26,
      0.8,
      0.92
    ],
    "level": [
      0.03,
      0.27,
      0.4
    ],
    "depths": [
      0.01,
      0.07,
      0.12
    ],
    "extinction": [
      0.28,
      0.09,
      0.07
    ],
    "sunlight": [
      4.6,
      4.1,
      3.4
    ],
    "shafts": 0.45
  },
  {
    "zenith": [
      0.22,
      0.74,
      0.76
    ],
    "level": [
      0.028,
      0.23,
      0.3
    ],
    "depths": [
      0.01,
      0.06,
      0.08
    ],
    "extinction": [
      0.28,
      0.09,
      0.08
    ],
    "sunlight": [
      4.5,
      4.1,
      3.2
    ],
    "shafts": 0.5
  },
  {
    "zenith": [
      0.4,
      0.58,
      0.34
    ],
    "level": [
      0.08,
      0.165,
      0.105
    ],
    "depths": [
      0.022,
      0.038,
      0.022
    ],
    "extinction": [
      0.22,
      0.14,
      0.24
    ],
    "sunlight": [
      4.2,
      3.9,
      2.8
    ],
    "shafts": 0.4
  },
  {
    "zenith": [
      0.16,
      0.58,
      0.92
    ],
    "level": [
      0.012,
      0.14,
      0.36
    ],
    "depths": [
      0.002,
      0.02,
      0.08
    ],
    "extinction": [
      0.32,
      0.1,
      0.05
    ],
    "sunlight": [
      4.7,
      4.1,
      3.4
    ],
    "shafts": 0.75
  }
];

export const HABITATS: Habitat[] = [
  {
    "id": "kelp_cathedral",
    "name": "Kelp forest",
    "text": "Giant kelp climbs from the rock toward the light while bull kelp trails its blades overhead. Red algae live in the shade below.",
    "zone": 1,
    "ground": 0,
    "span": 3.4,
    "reach": 34.0,
    "relief": 1.1,
    "focus": [
      0.4,
      1.5,
      2.75
    ],
    "outward": [
      0.05,
      -0.95,
      -0.2
    ],
    "distance": 7.4,
    "fov": 0.86,
    "exposure": 1.0,
    "shafts": 1.7,
    "sun": [
      -0.56,
      0.36,
      0.746
    ],
    "boulders": 11,
    "boulderRadius": 0.62,
    "plantings": [
      {
        "token": "giant_kelp",
        "count": 15,
        "inner": 2.2,
        "outer": 13.0,
        "scale": 1.0,
        "current": 0.4
      },
      {
        "token": "bull_kelp",
        "count": 4,
        "inner": 2.0,
        "outer": 9.0,
        "scale": 1.0,
        "current": 0.4
      },
      {
        "token": "forest_kelp",
        "count": 16,
        "inner": 1.4,
        "outer": 9.0,
        "scale": 0.8,
        "current": 0.35
      },
      {
        "token": "sugar_kelp",
        "count": 9,
        "inner": 1.6,
        "outer": 6.0,
        "scale": 0.55,
        "current": 0.45
      },
      {
        "token": "sea_beech",
        "count": 26,
        "inner": 1.0,
        "outer": 5.0,
        "scale": 1.8,
        "current": 0.3
      },
      {
        "token": "dragons_tongue",
        "count": 14,
        "inner": 1.0,
        "outer": 5.0,
        "scale": 1.0,
        "current": 0.3
      },
      {
        "token": "sea_sorrel",
        "count": 8,
        "inner": 1.8,
        "outer": 6.0,
        "scale": 0.7,
        "current": 0.4
      },
      {
        "token": "southern_sea_palm",
        "count": 8,
        "inner": 1.8,
        "outer": 7.0,
        "scale": 0.8,
        "current": 0.4
      }
    ]
  },
  {
    "id": "coral_lagoon",
    "name": "Coral lagoon",
    "text": "Chalky plates, giant single cells and creeping green siphons share a few square metres of warm, clear sand.",
    "zone": 2,
    "ground": 1,
    "span": 0.55,
    "reach": 6.0,
    "relief": 0.1,
    "focus": [
      0.0,
      0.1,
      0.085
    ],
    "outward": [
      0.1,
      -0.95,
      0.26
    ],
    "distance": 0.92,
    "fov": 0.62,
    "exposure": 0.95,
    "shafts": 1,
    "sun": [
      -0.34,
      -0.42,
      0.841
    ],
    "boulders": 7,
    "boulderRadius": 0.075,
    "plantings": [
      {
        "token": "killer_algae",
        "count": 5,
        "inner": 0.08,
        "outer": 0.9,
        "scale": 0.9,
        "current": 0.3
      },
      {
        "token": "sea_grapes",
        "count": 5,
        "inner": 0.05,
        "outer": 0.45,
        "scale": 1.0,
        "current": 0.3
      },
      {
        "token": "mermaids_fan",
        "count": 7,
        "inner": 0.06,
        "outer": 0.6,
        "scale": 1.0,
        "current": 0.2
      },
      {
        "token": "shaving_brush",
        "count": 8,
        "inner": 0.05,
        "outer": 0.5,
        "scale": 1.0,
        "current": 0.2
      },
      {
        "token": "money_plant",
        "count": 7,
        "inner": 0.06,
        "outer": 0.6,
        "scale": 1.0,
        "current": 0.2
      },
      {
        "token": "peacocks_tail",
        "count": 7,
        "inner": 0.08,
        "outer": 0.6,
        "scale": 1.0,
        "current": 0.2
      },
      {
        "token": "limu_kohu",
        "count": 6,
        "inner": 0.1,
        "outer": 0.7,
        "scale": 1.1,
        "current": 0.3
      },
      {
        "token": "mermaids_wineglass",
        "count": 5,
        "inner": 0.05,
        "outer": 0.35,
        "scale": 1.1,
        "current": 0.2
      },
      {
        "token": "sea_grape_red",
        "count": 5,
        "inner": 0.1,
        "outer": 0.7,
        "scale": 0.9,
        "current": 0.3
      },
      {
        "token": "sailors_eyeball",
        "count": 5,
        "inner": 0.06,
        "outer": 0.5,
        "scale": 0.9,
        "current": 0.2
      },
      {
        "token": "crown_sargassum",
        "count": 5,
        "inner": 0.12,
        "outer": 0.8,
        "scale": 0.8,
        "current": 0.2
      },
      {
        "token": "cactus_algae",
        "count": 7,
        "inner": 0.05,
        "outer": 0.5,
        "scale": 1.2,
        "current": 0.2
      },
      {
        "token": "turtle_grass",
        "count": 7,
        "inner": 0.7,
        "outer": 2.4,
        "scale": 1.0,
        "current": 0.4
      }
    ]
  },
  {
    "id": "seagrass_meadow",
    "name": "Seagrass meadow",
    "text": "Flowering plants that returned to the sea. Neptune grass and eelgrass bend together with every swell.",
    "zone": 3,
    "ground": 1,
    "span": 1.5,
    "reach": 16.0,
    "relief": 0.22,
    "focus": [
      0.0,
      0.6,
      0.36
    ],
    "outward": [
      -0.1,
      -0.98,
      0.06
    ],
    "distance": 2.1,
    "fov": 0.74,
    "exposure": 1.0,
    "shafts": 1,
    "sun": [
      -0.34,
      -0.42,
      0.841
    ],
    "boulders": 0,
    "boulderRadius": 0.5,
    "plantings": [
      {
        "token": "neptune_grass",
        "count": 52,
        "inner": 0.3,
        "outer": 6.0,
        "scale": 1.0,
        "current": 0.55
      },
      {
        "token": "eelgrass",
        "count": 34,
        "inner": 0.3,
        "outer": 5.0,
        "scale": 1.0,
        "current": 0.6
      },
      {
        "token": "turtle_grass",
        "count": 24,
        "inner": 0.2,
        "outer": 2.6,
        "scale": 1.0,
        "current": 0.5
      },
      {
        "token": "manatee_grass",
        "count": 12,
        "inner": 0.2,
        "outer": 2.4,
        "scale": 1.0,
        "current": 0.6
      },
      {
        "token": "paddle_grass",
        "count": 16,
        "inner": 0.1,
        "outer": 1.8,
        "scale": 1.6,
        "current": 0.3
      },
      {
        "token": "tape_seagrass",
        "count": 5,
        "inner": 0.8,
        "outer": 4.0,
        "scale": 1.0,
        "current": 0.6
      }
    ]
  },
  {
    "id": "wrack_shore",
    "name": "Wrack shore",
    "text": "Between the tides, wracks, dulse and Irish moss crowd every ledge that stays wet long enough.",
    "zone": 0,
    "ground": 0,
    "span": 0.75,
    "reach": 8.0,
    "relief": 0.3,
    "focus": [
      0.0,
      0.1,
      0.13
    ],
    "outward": [
      0.16,
      -0.94,
      0.3
    ],
    "distance": 1.25,
    "fov": 0.64,
    "exposure": 1.0,
    "shafts": 1,
    "sun": [
      -0.34,
      -0.42,
      0.841
    ],
    "boulders": 8,
    "boulderRadius": 0.16,
    "plantings": [
      {
        "token": "bladder_wrack",
        "count": 9,
        "inner": 0.1,
        "outer": 1.2,
        "scale": 1.0,
        "current": 0.35
      },
      {
        "token": "serrated_wrack",
        "count": 7,
        "inner": 0.15,
        "outer": 1.3,
        "scale": 0.8,
        "current": 0.35
      },
      {
        "token": "knotted_wrack",
        "count": 6,
        "inner": 0.2,
        "outer": 1.4,
        "scale": 0.8,
        "current": 0.4
      },
      {
        "token": "irish_moss",
        "count": 13,
        "inner": 0.06,
        "outer": 0.7,
        "scale": 1.2,
        "current": 0.2
      },
      {
        "token": "sea_lettuce",
        "count": 10,
        "inner": 0.08,
        "outer": 0.9,
        "scale": 0.9,
        "current": 0.35
      },
      {
        "token": "dulse",
        "count": 9,
        "inner": 0.1,
        "outer": 0.9,
        "scale": 0.9,
        "current": 0.35
      },
      {
        "token": "coral_weed",
        "count": 12,
        "inner": 0.05,
        "outer": 0.6,
        "scale": 1.3,
        "current": 0.2
      },
      {
        "token": "purple_laver",
        "count": 6,
        "inner": 0.1,
        "outer": 0.9,
        "scale": 0.9,
        "current": 0.35
      },
      {
        "token": "gut_weed",
        "count": 6,
        "inner": 0.1,
        "outer": 0.8,
        "scale": 0.7,
        "current": 0.4
      },
      {
        "token": "thongweed",
        "count": 3,
        "inner": 0.8,
        "outer": 1.8,
        "scale": 0.5,
        "current": 0.4
      },
      {
        "token": "velvet_horn",
        "count": 5,
        "inner": 0.12,
        "outer": 0.8,
        "scale": 1.0,
        "current": 0.3
      }
    ]
  }
];
