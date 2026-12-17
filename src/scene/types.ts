import type * as THREE from 'three';

export type SceneId =
  | 'desert'
  | 'ocean'
  | 'plane-desert'
  | 'plane-jungle'
  | 'plane-arctic'
  | 'plane-city'
  | 'train-city'
  | 'train-desert'
  | 'train-forest'
  | 'modern-asset'
  | 'old-asset'
  | 'aircraft-asset'
  | 'train-asset'
  | 'tank-asset'
  | 'comms-asset';
export type EnvironmentVariant = 'desert' | 'ocean';
export type AircraftVariant = 'desert' | 'jungle' | 'arctic' | 'city' | 'ocean';
export type TrainVariant = 'city' | 'desert' | 'forest' | 'arctic' | 'clean';
export type TrainCondition = 'intact' | 'abandoned' | 'wrecked';
export type TrainClass =
  | 'diesel-loco'
  | 'steam-loco'
  | 'steam-tender'
  | 'bullet-train'
  | 'electric-loco'
  | 'emd-f7'
  | 'passenger-diesel'
  | 'switcher-loco'
  | 'subway-emu'
  | 'passenger-coach'
  | 'boxcar'
  | 'tank-car'
  | 'flatcar'
  | 'hopper-car'
  | 'caboose';
export type AircraftEra = 'ww1' | 'ww2' | 'commercial' | 'military';
export type AircraftClass =
  | 'ww2-fighter'
  | 'ww2-spitfire'
  | 'ww2-p38'
  | 'ww2-bf109'
  | 'ww2-transport'
  | 'ww2-b17'
  | 'airliner-jet'
  | 'turboprop'
  | 'military-cargo'
  | 'military-dropship';

export type TankWeightClass = 'light' | 'medium' | 'heavy';

export type TankClass =
  | 'r50-viper'
  | 'c105-strider'
  | 'lx120-lynx'
  | 'l120-paladin'
  | 'm1x-vanguard'
  | 't94-volkov'
  | 'arc-valkyrie'
  | 'tiger-ironclad'
  | 'm140-kodiak'
  | 'obj295-monolith';

export type TankVariant = 'standard' | 'desert' | 'olive' | 'arctic' | 'urban';
export type TankDriveMode = 'bumps' | 'forward' | 'reverse' | 'pivot' | 'stop';

export type CommsCategory = 'tower' | 'satellite' | 'equipment';

export type CommsClass =
  | 'comms_cell_monopole'
  | 'comms_urban_spine'
  | 'comms_radar_tower'
  | 'comms_telemetry_dish'
  | 'comms_alpine_relay'
  | 'comms_vla_radio'
  | 'comms_trench_array'
  | 'comms_equipment_kit';

export interface CommsController {
  setWindSpeed: (mps: number) => void;
  setWiresLive: (live: boolean) => void;
  setTrackActive: (active: boolean) => void;
  getWireCount: () => number;
  resetWires: () => void;
}

export interface TankController {
  setDriveMode: (mode: TankDriveMode) => void;
  setSkirtsVisible: (visible: boolean) => void;
  setTurretSweep: (enabled: boolean) => void;
  fireGun: () => void;
}
export type RampMode = 'closed' | 'airdrop' | 'ground' | 'cycle';
export interface RampController {
  setMode: (mode: RampMode) => void;
  getMode: () => RampMode;
  getOpenAmount: () => number;
}
export type ShadingMode = 'flat-pbr' | 'faceted' | 'clay' | 'material-id';
export type OldShipClass = 'galleon' | 'caravel' | 'brigantine' | 'longship' | 'junk' | 'trireme';
export type ModernShipClass = 'freighter' | 'tanker' | 'corvette' | 'submarine' | 'icebreaker' | 'liner';

export interface DamageConfig {
  seed: number;
  /** 0.4 = light wrecking, 1.0 = standard AAA wreck, 1.6 = catastrophic shredded hull. */
  severity: number;
}

export const DEFAULT_DAMAGE: DamageConfig = { seed: 42, severity: 0.62 };

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export interface LightingMood {
  id: string;
  label: string;
  sunColor: string;
  sunIntensity: number;
  sunElevation: number; // degrees
  sunAzimuth: number;   // degrees
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fillColor: string;
  fillIntensity: number;
  rimColor: string;
  rimIntensity: number;
  fogColor: string;
  fogDensity: number;
  skyZenith: string;
  skyHorizon: string;
  skyGround: string;
  sunDiscColor: string;
  exposure: number;
  godRayOpacity?: number;
  godRayColor?: string;
}

export interface SceneStats {
  triangles: number;
  vertices: number;
  meshes: number;
  materials: number;
  exportableMeshes: number;
}

export interface AnimatedRig {
  update: (elapsed: number, dt: number) => void;
}

export interface RacePortal {
  id: string;
  ship: string;
  kind: 'tunnel' | 'split' | 'deck-gap';
  /** World-space portal center & entry/exit guide points. */
  entry: [number, number, number];
  center: [number, number, number];
  exit: [number, number, number];
  width: number;
  height: number;
}

export interface BreakableTriggerMeta {
  id: string;
  ship: string;
  style: 'steel-grate' | 'wood-planks' | 'glass-atrium';
  center: [number, number, number];
  size: [number, number, number];
  /** Node name inside the exported glTF scene for engine trigger/destruction hookup. */
  nodeName: string;
}

export interface RaceTrackData {
  scene: string;
  closed: boolean;
  waypoints: [number, number, number][];
  portals: RacePortal[];
  breakables: BreakableTriggerMeta[];
}

export interface RaceController {
  setShowPath: (visible: boolean) => void;
  triggerBreak: (id?: string) => void;
  restoreAll: () => void;
  isAnyBroken: () => boolean;
  setDriveMode: (active: boolean) => void;
  isDriveMode: () => boolean;
  getDrivePose: () => { pos: THREE.Vector3; look: THREE.Vector3 } | null;
}

export interface BuiltScene {
  id: SceneId;
  title: string;
  subtitle: string;
  variant: EnvironmentVariant;
  root: THREE.Group;        // All exportable geometry (pure flat PBR materials)
  fxGroup: THREE.Group;     // Non-exported atmosphere FX (sky dome, god rays, water surface, particles, race ribbon)
  cameras: CameraPreset[];
  moods: LightingMood[];
  defaultMoodId: string;
  stats: SceneStats;
  animated: AnimatedRig[];
  isTurntable?: boolean;
  exportName: string;
  raceTrack?: RaceTrackData;
  raceController?: RaceController;
  rampController?: RampController;
  tankController?: TankController;
  commsController?: CommsController;
  /** Optional keyframe AnimationClips embedded into exported binary glTF 2.0 (.glb). */
  animations?: THREE.AnimationClip[];
}

export interface HullFootprint {
  cx: number;
  cz: number;
  yaw: number;      // radians rotation.y
  halfLen: number;
  halfBeam: number;
  scourDepth: number;
  driftHeight: number;
  driftSide: 1 | -1;
}

export type HeightFn = (x: number, z: number) => number;
