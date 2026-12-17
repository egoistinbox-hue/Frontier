import { DEG } from '../core/math.js';

// Camera presets — shared by the live viewer, the "hero shot" buttons and the
// offline screenshot renderer. Look coordinates are world-space.
export const cameraPresets = {
  desert: [
    { id: 'hero', name: 'Hero · starboard bow', pos: [52, 13.5, 40], look: [-4, 6.5, -2], fov: 46, near: 0.15, far: 2600 },
    { id: 'bow', name: 'Bow close · buried forefoot', pos: [54, 5.5, 16], look: [30, 4.0, 2], fov: 52 },
    { id: 'keel', name: 'Low · keel & sand fan', pos: [36, 6.4, -21], look: [4, 3.2, 3], fov: 52 },
    { id: 'deck', name: 'On deck · masts & funnel', pos: [-2, 12.5, 12], look: [-24, 8.0, -2], fov: 58 },
    { id: 'stern', name: 'Stern · dune crest', pos: [-64, 12, -20], look: [-24, 6.5, 2], fov: 46 },
    { id: 'aerial', name: 'Aerial · whole wreck', pos: [30, 58, 78], look: [-4, 2, -4], fov: 40 },
  ],
  ocean: [
    { id: 'hero', name: 'Hero · midships', pos: [18, -10.5, 22], look: [-6, -13.8, 0], fov: 58, near: 0.1, far: 340 },
    { id: 'bow', name: 'Bow · prow & anchor', pos: [40, -12.5, 12], look: [31, -14.2, -1], fov: 58 },
    { id: 'wreck', name: 'Through the breach', pos: [-22, -13, 16], look: [6, -14.5, -2], fov: 62 },
    { id: 'deck', name: 'Bridge & funnel', pos: [-36, -4.5, 16], look: [-44, -9.5, 0], fov: 54 },
    { id: 'reef', name: 'Reef · coral garden', pos: [50, -12.5, -30], look: [20, -15.5, -4], fov: 52 },
    { id: 'top', name: 'Rising · light shafts', pos: [10, 2, 40], look: [-4, -16, 0], fov: 60 },
  ],
};

export const LIGHT_PRESETS = {
  desert: { label: 'Golden hour' },
  ocean: { label: 'Morning, 7–12 m' },
};
