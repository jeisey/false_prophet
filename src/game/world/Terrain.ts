/**
 * Terrain: the collision/terrain grid of a map. The painted ground
 * (paintGround.ts) is derived from the same MapDef, so visuals and collision
 * always agree.
 */
import { CELL, type MapDef, type RegionId, type Vec } from '../../data/map';

export const T_OCEAN = 0;
export const T_LAND = 1;
export const T_BOG = 2;
export const T_ROCK = 3;
export const T_DEEP = 4;
export const T_BARRIER = 5;
export const T_GATE = 6;
/** Asphalt: walkable and faster than open ground. */
export const T_ROAD = 7;

export function pointInPoly(x: number, y: number, poly: Vec[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi) inside = !inside;
  }
  return inside;
}

export function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function distToPolyline(px: number, py: number, pts: Vec[]): number {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, distToSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  return d;
}

export class Terrain {
  readonly cols: number;
  readonly rows: number;
  readonly grid: Uint8Array;
  readonly region: Uint8Array;
  /** Distance to the nearest trail or road edge (decor keeps clear of both). */
  readonly trailDist: Float32Array;
  /** Region ids by index into `region`; the finale is always last. */
  private readonly regionIds: RegionId[];
  barrierClosed = true;
  gateLocked = true;

  /** `roadSpeed` is the ground-speed multiplier on asphalt. */
  constructor(readonly map: MapDef, private readonly roadSpeed = 1) {
    this.cols = Math.ceil(map.world.width / CELL);
    this.rows = Math.ceil(map.world.height / CELL);
    this.regionIds = [...map.regions.map((r) => r.id), map.finale.region];
    const n = this.cols * this.rows;
    this.grid = new Uint8Array(n);
    this.region = new Uint8Array(n);
    this.trailDist = new Float32Array(n);
    this.build();
  }

  private build(): void {
    const { cols, rows, map } = this;
    const { finale, start } = map;
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const i = cy * cols + cx;
        const x = cx * CELL + CELL / 2;
        const y = cy * CELL + CELL / 2;
        let tdist = Infinity;
        for (const tr of map.trails) tdist = Math.min(tdist, distToPolyline(x, y, tr));
        let road = false;
        for (const rd of map.roads) {
          const d = distToPolyline(x, y, rd.pts) - rd.w / 2;
          if (d < 0) road = true;
          tdist = Math.min(tdist, Math.max(0, d) + 20);
        }
        this.trailDist[i] = tdist;
        if (!pointInPoly(x, y, map.outline)) {
          this.grid[i] = T_OCEAN;
          continue;
        }
        let t = T_LAND;
        for (const w of map.water) {
          const d = ((x - w.x) / w.rx) ** 2 + ((y - w.y) / w.ry) ** 2;
          if (d < 1) t = w.kind === 'deep' ? T_DEEP : T_BOG;
        }
        for (const c of map.cliffs) if (distToPolyline(x, y, c.pts) < c.w / 2) t = T_ROCK;
        for (const s of map.solids) if (Math.hypot(x - s.x, y - s.y) < s.r) t = T_ROCK;
        if (road) t = T_ROAD;
        // keep site pads and the start area clear
        for (const s of map.sites) if (Math.hypot(x - s.x, y - s.y) < map.padRadius) t = T_LAND;
        if (t !== T_ROAD && Math.hypot(x - start.x, y - start.y) < 90) t = T_LAND;
        const dFinale = Math.hypot(x - finale.x, y - finale.y);
        if (Math.abs(dFinale - finale.barrierRadius) < finale.barrierThickness / 2) {
          const ang = Math.atan2(y - finale.y, x - finale.x);
          const diff = Math.abs(normAngle(ang - finale.gateAngle));
          t = diff < finale.gateHalfWidth ? T_GATE : T_BARRIER;
        }
        // the landmark in the middle is solid
        const sol = finale.solid;
        if (Math.hypot(x - finale.x - sol.dx, (y - finale.y - sol.dy) * sol.squash) < sol.r) t = T_ROCK;
        this.grid[i] = t;
        this.region[i] = this.regionIndexAt(x, y);
      }
    }
  }

  private regionIndexAt(x: number, y: number): number {
    const { finale, regions, fallbackRegion } = this.map;
    if (Math.hypot(x - finale.x, y - finale.y) < finale.barrierRadius) return regions.length;
    for (let k = regions.length - 1; k >= 0; k--) if (pointInPoly(x, y, regions[k].poly)) return k;
    return this.regionIds.indexOf(fallbackRegion);
  }

  cellIndex(x: number, y: number): number {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return -1;
    return cy * this.cols + cx;
  }

  typeAt(x: number, y: number): number {
    const i = this.cellIndex(x, y);
    return i < 0 ? T_OCEAN : this.grid[i];
  }

  regionAt(x: number, y: number): RegionId {
    const i = this.cellIndex(x, y);
    return i < 0 ? this.map.fallbackRegion : this.regionIds[this.region[i]];
  }

  isWalkable(x: number, y: number): boolean {
    const t = this.typeAt(x, y);
    if (t === T_LAND || t === T_BOG || t === T_ROAD) return true;
    if (t === T_BARRIER) return !this.barrierClosed;
    if (t === T_GATE) return !this.barrierClosed || !this.gateLocked;
    return false;
  }

  /** Slower in bog/quicksand, faster on asphalt, 1 elsewhere. */
  speedFactor(x: number, y: number): number {
    const t = this.typeAt(x, y);
    return t === T_BOG ? 0.6 : t === T_ROAD ? this.roadSpeed : 1;
  }

  /** Move a circle with sliding collision. Returns the new position. */
  move(x: number, y: number, dx: number, dy: number, r: number): [number, number] {
    const ok = (px: number, py: number) =>
      this.isWalkable(px, py) &&
      this.isWalkable(px + r * 0.7, py) &&
      this.isWalkable(px - r * 0.7, py) &&
      this.isWalkable(px, py + r * 0.5) &&
      this.isWalkable(px, py - r * 0.5);
    const nx = x + dx;
    const ny = y + dy;
    if (ok(nx, ny)) return [nx, ny];
    if (dx !== 0 && ok(nx, y)) return [nx, y];
    if (dy !== 0 && ok(x, ny)) return [x, ny];
    if (!ok(x, y)) {
      // stuck inside something (e.g. a barrier just closed): nudge out
      const p = this.nearestWalkable(x, y, 200);
      return p ?? [x, y];
    }
    return [x, y];
  }

  /** Cheap single-point move for enemies. */
  moveSimple(x: number, y: number, dx: number, dy: number): [number, number] {
    const nx = x + dx;
    const ny = y + dy;
    if (this.isWalkable(nx, ny)) return [nx, ny];
    if (this.isWalkable(nx, y)) return [nx, y];
    if (this.isWalkable(x, ny)) return [x, ny];
    return [x, y];
  }

  nearestWalkable(x: number, y: number, maxR = 400): [number, number] | null {
    if (this.isWalkable(x, y)) return [x, y];
    for (let r = CELL; r <= maxR; r += CELL) {
      const steps = Math.max(8, Math.floor((r * Math.PI * 2) / CELL));
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (this.isWalkable(px, py)) return [px, py];
      }
    }
    return null;
  }

  /** Straight-line walkability check (coarse). */
  lineWalkable(x1: number, y1: number, x2: number, y2: number): boolean {
    const d = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.ceil(d / CELL);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.isWalkable(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
    }
    return true;
  }
}

export function normAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
