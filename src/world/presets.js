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
  crashDesert: [
    { id: 'hero', name: 'Hero · biplane in the dunes', pos: [9, 3.0, 11], look: [-4, 1.3, 0], fov: 46, near: 0.1, far: 2600 },
    { id: 'nose', name: 'Nose · buried cowling', pos: [7.5, 1.7, 4.5], look: [1.4, 1.1, 0], fov: 50 },
    { id: 'breach', name: 'Breach · torn wing', pos: [0.5, 2.4, 5.2], look: [-4, 1.4, 0], fov: 58 },
    { id: 'tail', name: 'Tail · fin & wake', pos: [-12, 3.2, -4.5], look: [-6, 1.2, 0], fov: 50 },
    { id: 'wing', name: 'Wing · skewed & sanded', pos: [-13, 1.9, -8.5], look: [-4, 1.2, 0], fov: 50 },
    { id: 'aerial', name: 'Aerial · lone wreck', pos: [6, 26, 30], look: [-4, 0.5, 0], fov: 42 },
  ],
  crashCity: [
    { id: 'hero', name: 'Hero · street canyon', pos: [44, 12.5, 6.5], look: [-6, 8.5, 0], fov: 48, near: 0.15, far: 2400 },
    { id: 'nose', name: 'Nose · cratered street', pos: [29, 3.0, 5.5], look: [12, 2.2, 0], fov: 58 },
    { id: 'breach', name: 'Breach · fire & frames', pos: [-13, 5.2, 12.5], look: [-2, 5.2, 0], fov: 56 },
    { id: 'tail', name: 'Tail · between towers', pos: [-44, 16, 4.5], look: [-12, 9, 0], fov: 52 },
    { id: 'down', name: 'Down · rubble & tape', pos: [11, 1.7, 4.5], look: [0, 4.2, 0], fov: 62 },
    { id: 'aerial', name: 'Aerial · gutted block', pos: [48, 76, 24], look: [-4, 4, 0], fov: 42 },
  ],
  crashSnow: [
    { id: 'hero', name: 'Hero · whiteout', pos: [19, 5.0, 15], look: [-1, 1.8, 0], fov: 48, near: 0.15, far: 2600 },
    { id: 'nose', name: 'Nose · glazed & torn', pos: [12.5, 1.7, 4.5], look: [6.5, 1.4, 0], fov: 56 },
    { id: 'breach', name: 'Breach · ember glow', pos: [-1, 2.5, 7.5], look: [-2.5, 1.5, 1.6], fov: 58 },
    { id: 'tail', name: 'Tail · frost & drift', pos: [-17, 4.5, -8], look: [-6, 2.2, 0], fov: 50 },
    { id: 'engine', name: 'Engine · torn off', pos: [-10.2, 1.5, -14.6], look: [-4.2, 0.5, -10.4], fov: 50 },
    { id: 'aerial', name: 'Aerial · frozen plateau', pos: [15, 22, 26], look: [-1, 0.6, 0], fov: 44 },
  ],
};

export const LIGHT_PRESETS = {
  crashDesert: { label: 'Late golden hour, dust haze' },
  crashCity: { label: 'Low orange sun, smoke' },
  crashSnow: { label: 'Blue hour, snow squall' },
  desert: { label: 'Golden hour' },
  ocean: { label: 'Morning, 7–12 m' },
};

// Air-crash scene metadata (mode bar label, subtitle, aircraft model).
export const CRASH_SCENES = {
  crashDesert: { label: 'DUNE GRAVE', sub: 'WW1 biplane · out of fuel over the dunes' },
  crashCity: { label: 'CANYON OF GLASS', sub: 'Modern widebody · down a downtown street' },
  crashSnow: { label: 'WHITEOUT', sub: 'WW2 night bomber · forced down on the frozen plateau' },
};
