/**
 * Shared shape of a playable map. Every level is one `MapDef`: collision, the
 * painted ground, decor, objectives and signs are all derived from it, so the
 * same systems run any level.
 */
import type { EnemyKind, MinibossKind } from './enemies';

export type Vec = [number, number];

/** Collision/terrain grid resolution (units per cell), shared by every map. */
export const CELL = 16;

export type RegionId =
  // level 1: the island
  | 'beach' | 'rattlewood' | 'brassmire' | 'ridge' | 'crater' | 'spire'
  // level 2: the outskirts of Vegas
  | 'crossroads' | 'dunes' | 'gulch' | 'boneyard' | 'funland' | 'strip' | 'pit';

export interface RegionDef {
  id: RegionId;
  name: string;
  /** Painted ground colors [base, highlight]. */
  ground: [string, string];
  poly: Vec[];
  /** Enemy mix weights while the band is in this region. */
  mix: Partial<Record<EnemyKind, number>>;
  decor: { kind: string; density: number }[];
}

export type SiteId = 'A' | 'B' | 'C' | 'D';

export interface SiteDef {
  id: SiteId;
  region: RegionId;
  x: number;
  y: number;
  miniboss: MinibossKind;
  /** Number of rescues required before this signal appears. */
  unlockAfter: number;
}

export interface SignDef {
  x: number;
  y: number;
  text: string;
  style: 'region' | 'alien' | 'note';
}

export interface FinaleDef {
  /** Region id reported inside the ring. */
  region: RegionId;
  x: number;
  y: number;
  /** Barrier ring radius (blocked until the full band assembles). */
  barrierRadius: number;
  barrierThickness: number;
  /** Opening in the barrier (radians). */
  gateAngle: number;
  gateHalfWidth: number;
  portal: { x: number; y: number };
  /** Solid footprint of the landmark building, relative to the centre. */
  solid: { dx: number; dy: number; r: number; squash: number };
}

export interface MapDef {
  /** Global position scale applied to the handcrafted layout. */
  scale: number;
  world: { width: number; height: number };
  outline: Vec[];
  /** Later regions win where polygons overlap. */
  regions: RegionDef[];
  /** Region reported for walkable ground no polygon covers. */
  fallbackRegion: RegionId;
  finale: FinaleDef;
  start: { x: number; y: number };
  sites: SiteDef[];
  /** Impassable rock walls: polylines with thickness. */
  cliffs: { pts: Vec[]; w: number }[];
  /** Impassable pools and slowing ground (bog, quicksand). Ellipses. */
  water: { x: number; y: number; rx: number; ry: number; kind: 'deep' | 'bog' }[];
  /** Solid props stamped into the collision grid. */
  solids: { x: number; y: number; r: number }[];
  /** Trails painted on the ground to guide routes (decor keeps off them). */
  trails: Vec[][];
  /** Asphalt: the band runs faster here, and something else uses it too. */
  roads: { id: string; pts: Vec[]; w: number }[];
  /** Breakable road cases (contain an upgrade or supplies). */
  roadCases: Vec[];
  /** One-pull slot machine shrines (level 2). */
  slots: Vec[];
  signs: SignDef[];
  /** Radius of the cleared pad around each rescue site. */
  padRadius: number;
  /** Camera clear color outside the painted ground. */
  background: string;
}

/** Position helpers for a layout authored at 1x and scaled by `k`. */
export function scaler(k: number): { P: (v: number) => number; PV: (pts: Vec[]) => Vec[] } {
  const P = (v: number) => Math.round(v * k);
  return { P, PV: (pts) => pts.map(([x, y]) => [P(x), P(y)] as Vec) };
}
