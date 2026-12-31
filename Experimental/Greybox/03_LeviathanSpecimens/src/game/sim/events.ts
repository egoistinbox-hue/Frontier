/** Everything the simulation tells the presentation layer. */
export type PingKind = "danger" | "portal" | "item" | "help" | "clear";
export interface Shard {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  style: number;
  tint: number;
}
export type SimEvent =
  | { k: "breach" | "dive"; x: number; y: number; z: number; r: number; dx: number; dz: number; power: number; wet: boolean; lev: number }
  | { k: "bite"; x: number; y: number; z: number; r: number; hit: boolean; lev: number }
  | { k: "slam"; x: number; y: number; z: number; r: number }
  | { k: "shatter"; x: number; y: number; z: number; shards: Shard[]; big: boolean }
  | { k: "tree"; x: number; y: number; z: number; h: number }
  | { k: "blast"; x: number; y: number; z: number; color: number }
  | { k: "sonar"; x: number; y: number; z: number; r: number; veh: number }
  | { k: "echo"; x: number; y: number; z: number; r: number; lev: number }
  | { k: "ping"; x: number; y: number; z: number; kind: PingKind; veh: number; text: string }
  | { k: "roar"; x: number; y: number; z: number; lev: number; jam: boolean }
  | { k: "portal"; x: number; y: number; z: number; out: boolean; color: number }
  | { k: "pickup"; x: number; y: number; z: number; color: number }
  | { k: "smoke"; x: number; y: number; z: number; r: number }
  | { k: "emp"; x: number; y: number; z: number; r: number }
  | { k: "jet"; x: number; y: number; z: number }
  | { k: "gulp"; x: number; y: number; z: number; r: number; big: boolean }
  | { k: "uproot"; x: number; y: number; z: number; r: number }
  | { k: "ignite"; x: number; y: number; z: number; r: number }
  | { k: "crash"; x: number; y: number; z: number; power: number };
export type Emit = (e: SimEvent) => void;
