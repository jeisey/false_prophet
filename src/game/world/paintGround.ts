/**
 * Painted ground: one big low-resolution canvas per stage, derived from the
 * stage's MapDef.
 */
import type { MapDef, Vec } from '../../data/map';
import type { StageId } from '../../data/stages';

/** World units per painted pixel. */
export const GROUND_SCALE = 4;

export function paintGround(stage: StageId, map: MapDef): HTMLCanvasElement {
  return stage === 'vegas' ? paintVegas(map) : paintIsland(map);
}

/** Smooth open path through a polyline (quadratic midpoints). */
function curve(ctx: CanvasRenderingContext2D, pts: Vec[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
}

function polyline(ctx: CanvasRenderingContext2D, pts: Vec[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
}

/** Level 2: night desert, dead mesas, wet-looking asphalt and neon spill. */
function paintVegas(map: MapDef): HTMLCanvasElement {
  const { world, outline, finale } = map;
  const c = document.createElement('canvas');
  c.width = world.width / GROUND_SCALE;
  c.height = world.height / GROUND_SCALE;
  const ctx = c.getContext('2d')!;
  ctx.scale(1 / GROUND_SCALE, 1 / GROUND_SCALE);
  const rnd = mulberry(777);
  const closed = (pts: Vec[]) => {
    polyline(ctx, pts);
    ctx.closePath();
  };

  // mesa country beyond the edge: stacked contour bands
  ctx.fillStyle = map.background;
  ctx.fillRect(0, 0, world.width, world.height);
  ctx.lineJoin = 'round';
  for (const [w, col] of [[460, '#120a1e'], [330, '#1b0f2a'], [220, '#281638'], [120, '#3a2048'], [46, '#5a3158']] as [number, string][]) {
    closed(outline);
    ctx.lineWidth = w;
    ctx.strokeStyle = col;
    ctx.stroke();
  }

  ctx.save();
  closed(outline);
  ctx.clip();
  ctx.fillStyle = map.regions[0].ground[0];
  ctx.fillRect(0, 0, world.width, world.height);
  for (const r of map.regions) {
    ctx.save();
    ctx.shadowColor = r.ground[0];
    ctx.shadowBlur = 70;
    closed(r.poly);
    ctx.fillStyle = r.ground[0];
    ctx.fill();
    ctx.restore();
    ctx.save();
    closed(r.poly);
    ctx.clip();
    const xs = r.poly.map((p) => p[0]);
    const ys = r.poly.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const y0 = Math.min(...ys);
    const rw = Math.max(...xs) - x0;
    const rh = Math.max(...ys) - y0;
    for (let i = 0; i < 260; i++) {
      ctx.globalAlpha = 0.16 + rnd() * 0.24;
      ctx.fillStyle = i % 3 ? r.ground[1] : '#000000';
      ctx.beginPath();
      ctx.ellipse(x0 + rnd() * rw, y0 + rnd() * rh, 30 + rnd() * 90, 14 + rnd() * 44, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (r.id === 'dunes') {
      // wind-combed crests: a lit edge with a shadow under it
      for (let i = 0; i < 120; i++) {
        const x = x0 + rnd() * rw;
        const y = y0 + rnd() * rh;
        const w = 140 + rnd() * 260;
        const bend = 26 + rnd() * 30;
        for (const [dy, col, lw] of [[7, 'rgba(20,8,30,0.5)', 14], [0, 'rgba(255,190,190,0.16)', 6]] as [number, string, number][]) {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.moveTo(x, y + dy);
          ctx.quadraticCurveTo(x + w * 0.45, y - bend + dy, x + w, y + 10 + dy);
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
      }
    } else if (r.id === 'gulch') {
      // cracked wash
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#1c0a14';
      ctx.lineWidth = 5;
      for (let i = 0; i < 260; i++) {
        let x = x0 + rnd() * rw;
        let y = y0 + rnd() * rh;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) ctx.lineTo((x += (rnd() - 0.5) * 90), (y += (rnd() - 0.5) * 70));
        ctx.stroke();
      }
    } else if (r.id === 'funland' || r.id === 'boneyard') {
      // spilled light: puddles of color with nothing left to cast them
      const cols = r.id === 'funland' ? ['255,58,208', '255,207,58', '255,90,60'] : ['47,230,255', '255,58,208', '125,255,106'];
      for (let i = 0; i < 46; i++) {
        const x = x0 + rnd() * rw;
        const y = y0 + rnd() * rh;
        const rad = 90 + rnd() * 130;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, `rgba(${cols[i % 3]},0.17)`);
        g.addColorStop(1, `rgba(${cols[i % 3]},0)`);
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  // feather the borders: each region bleeds soft patches of itself next door
  for (const r of map.regions) {
    for (let i = 0; i < r.poly.length; i++) {
      const [ax, ay] = r.poly[i];
      const [bx, by] = r.poly[(i + 1) % r.poly.length];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 60);
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * k) / n + (rnd() - 0.5) * 150;
        const y = ay + ((by - ay) * k) / n + (rnd() - 0.5) * 150;
        const rad = 70 + rnd() * 90;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, `${r.ground[0]}b0`);
        g.addColorStop(1, `${r.ground[0]}00`);
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }
  }

  // footpaths: packed dirt
  ctx.lineCap = 'round';
  for (const tr of map.trails) {
    curve(ctx, tr);
    ctx.lineWidth = 92;
    ctx.strokeStyle = 'rgba(120,84,96,0.26)';
    ctx.stroke();
    ctx.lineWidth = 44;
    ctx.strokeStyle = 'rgba(168,122,120,0.22)';
    ctx.stroke();
  }

  // quicksand + pools
  for (const w of map.water) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.scale(1, w.ry / w.rx);
    if (w.kind === 'bog') {
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, w.rx);
      g.addColorStop(0, 'rgba(18,8,22,0.95)');
      g.addColorStop(0.75, 'rgba(92,60,70,0.9)');
      g.addColorStop(1, 'rgba(120,84,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, w.rx * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      for (let k = 1; k < 6; k++) {
        ctx.strokeStyle = `rgba(214,160,150,${0.1 + k * 0.035})`;
        ctx.beginPath();
        ctx.arc(0, 0, (w.rx * k) / 6, k, k + 4.6);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#d8d0dc';
      ctx.beginPath();
      ctx.arc(0, 0, w.rx * 1.1, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, w.rx);
      g.addColorStop(0, '#0c5a52');
      g.addColorStop(1, '#2dffc8');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, w.rx, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // asphalt
  for (const rd of map.roads) {
    polyline(ctx, rd.pts);
    ctx.lineCap = 'butt';
    ctx.lineWidth = rd.w + 34;
    ctx.strokeStyle = 'rgba(10,6,16,0.55)';
    ctx.stroke();
    ctx.lineWidth = rd.w;
    ctx.strokeStyle = '#17141f';
    ctx.stroke();
    ctx.lineWidth = rd.w - 14;
    ctx.strokeStyle = '#211d2b';
    ctx.stroke();
    // shoulder lines: stroke wide, then cover the middle again
    ctx.lineWidth = rd.w - 30;
    ctx.strokeStyle = '#8f88a0';
    ctx.stroke();
    ctx.lineWidth = rd.w - 40;
    ctx.strokeStyle = '#211d2b';
    ctx.stroke();
  }
  for (const rd of map.roads) {
    polyline(ctx, rd.pts);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#d8a62c';
    ctx.setLineDash([64, 46]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // skid marks where the bus came down
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(4,2,8,0.75)';
  const k = map.scale;
  for (const off of [0, 44]) {
    ctx.beginPath();
    ctx.moveTo((2210 + off) * k, 2900 * k);
    ctx.quadraticCurveTo((2230 + off) * k, 2660 * k, (2440 + off) * k, 2500 * k);
    ctx.stroke();
  }

  // the Pit: neon spill, then a casino carpet of rings and wedges
  const spill = ctx.createRadialGradient(finale.x, finale.y, 200, finale.x, finale.y, 1000);
  spill.addColorStop(0, 'rgba(255,58,208,0.34)');
  spill.addColorStop(0.55, 'rgba(120,40,190,0.2)');
  spill.addColorStop(1, 'rgba(120,40,190,0)');
  ctx.fillStyle = spill;
  ctx.beginPath();
  ctx.arc(finale.x, finale.y, 1000, 0, Math.PI * 2);
  ctx.fill();
  const R = finale.barrierRadius - 20;
  ctx.fillStyle = '#12060f';
  ctx.beginPath();
  ctx.arc(finale.x, finale.y, R, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? '#3a0a18' : '#160d1c';
    ctx.beginPath();
    ctx.arc(finale.x, finale.y, R - 30, a0, a0 + Math.PI / 12);
    ctx.arc(finale.x, finale.y, R - 150, a0 + Math.PI / 12, a0, true);
    ctx.closePath();
    ctx.fill();
  }
  for (const [rr, col, lw] of [[R - 24, '#d8a62c', 10], [R - 156, '#d8a62c', 8], [250, 'rgba(255,58,208,0.55)', 7], [140, 'rgba(47,230,255,0.45)', 6]] as [number, string, number][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(finale.x, finale.y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // mesas: strata from dark skirt to a moonlit rim
  ctx.lineCap = 'round';
  for (const cl of map.cliffs) {
    for (const [w, col, dy] of [[cl.w + 40, 'rgba(0,0,0,0.5)', 14], [cl.w, '#3b1c30', 0], [cl.w * 0.74, '#54283c', -5], [cl.w * 0.48, '#74394a', -10], [cl.w * 0.24, '#96505a', -14]] as [number, string, number][]) {
      ctx.save();
      ctx.translate(0, dy);
      polyline(ctx, cl.pts);
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.restore();
    }
  }

  // rescue pads: a poker chip the size of a stage
  for (const s of map.sites) {
    const pr = map.padRadius - 30;
    ctx.fillStyle = '#160a18';
    ctx.beginPath();
    ctx.arc(s.x, s.y, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 26;
    ctx.strokeStyle = 'rgba(179,18,58,0.75)';
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(239,228,204,0.7)';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, pr, a, a + 0.26);
      ctx.stroke();
    }
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(255,207,58,0.45)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, pr - 48, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  return c;
}

/** Level 1: the island. */
function paintIsland(map: MapDef): HTMLCanvasElement {
  const { world, outline, finale } = map;
  const w = world.width / GROUND_SCALE;
  const h = world.height / GROUND_SCALE;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.scale(1 / GROUND_SCALE, 1 / GROUND_SCALE);
  const path = (pts: Vec[]) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
    ctx.closePath();
  };
  const rnd = mulberry(42);

  // ocean
  ctx.fillStyle = '#03060b';
  ctx.fillRect(0, 0, world.width, world.height);
  ctx.strokeStyle = 'rgba(47,230,255,0.05)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 260; i++) {
    const x = rnd() * world.width;
    const y = rnd() * world.height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 40, y - 10, x + 90, y);
    ctx.stroke();
  }
  // shallows glow
  path(outline);
  ctx.lineWidth = 160;
  ctx.strokeStyle = 'rgba(20,90,110,0.35)';
  ctx.stroke();
  ctx.lineWidth = 70;
  ctx.strokeStyle = 'rgba(47,230,255,0.18)';
  ctx.stroke();

  // land
  ctx.save();
  path(outline);
  ctx.clip();
  ctx.fillStyle = '#16141a';
  ctx.fillRect(0, 0, world.width, world.height);
  for (const r of map.regions) {
    ctx.save();
    ctx.shadowColor = r.ground[0];
    ctx.shadowBlur = 60;
    path(r.poly);
    ctx.fillStyle = r.ground[0];
    ctx.fill();
    ctx.restore();
    // mottled texture
    ctx.save();
    path(r.poly);
    ctx.clip();
    for (let i = 0; i < 900; i++) {
      const x = rnd() * world.width;
      const y = rnd() * world.height;
      ctx.fillStyle = i % 3 ? r.ground[1] : 'rgba(0,0,0,0.35)';
      ctx.globalAlpha = 0.25 + rnd() * 0.3;
      ctx.beginPath();
      ctx.ellipse(x, y, 20 + rnd() * 60, 12 + rnd() * 40, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  // beach sand toward the shore
  ctx.save();
  path(outline);
  ctx.lineWidth = 120;
  ctx.strokeStyle = 'rgba(70,58,46,0.55)';
  ctx.stroke();
  ctx.restore();

  // crater bowl
  const cg = ctx.createRadialGradient(finale.x, finale.y, 100, finale.x, finale.y, 900);
  cg.addColorStop(0, 'rgba(10,6,12,0.95)');
  cg.addColorStop(0.55, 'rgba(18,12,22,0.7)');
  cg.addColorStop(1, 'rgba(18,12,22,0)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(finale.x, finale.y, 900, 0, Math.PI * 2);
  ctx.fill();
  // arena floor: obsidian with rune rings
  ctx.fillStyle = '#0b080e';
  ctx.beginPath();
  ctx.arc(finale.x, finale.y, finale.barrierRadius - 20, 0, Math.PI * 2);
  ctx.fill();
  for (const [rr, a] of [[200, 0.35], [320, 0.25], [440, 0.3]] as [number, number][]) {
    ctx.strokeStyle = `rgba(255,42,42,${a})`;
    ctx.lineWidth = 6;
    ctx.setLineDash([40, 26]);
    ctx.beginPath();
    ctx.arc(finale.x, finale.y + 60, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // bog + deep water
  for (const wtr of map.water) {
    ctx.save();
    ctx.translate(wtr.x, wtr.y);
    ctx.scale(1, wtr.ry / wtr.rx);
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, wtr.rx);
    if (wtr.kind === 'bog') {
      g.addColorStop(0, 'rgba(70,100,18,0.95)');
      g.addColorStop(0.7, 'rgba(38,52,14,0.95)');
      g.addColorStop(1, 'rgba(30,40,14,0)');
    } else {
      g.addColorStop(0, 'rgba(4,10,18,1)');
      g.addColorStop(0.85, 'rgba(8,30,40,1)');
      g.addColorStop(1, 'rgba(47,230,255,0.2)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, wtr.rx * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // trails
  for (const tr of map.trails) {
    ctx.beginPath();
    ctx.moveTo(tr[0][0], tr[0][1]);
    for (const [x, y] of tr.slice(1)) ctx.lineTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 86;
    ctx.strokeStyle = 'rgba(66,52,40,0.55)';
    ctx.stroke();
    ctx.lineWidth = 40;
    ctx.strokeStyle = 'rgba(96,78,58,0.4)';
    ctx.stroke();
  }

  // crash gouge on the beach
  ctx.lineWidth = 90;
  ctx.strokeStyle = 'rgba(10,8,8,0.65)';
  ctx.beginPath();
  const K = map.scale;
  ctx.moveTo(2250 * K, 5250 * K);
  ctx.quadraticCurveTo(1900 * K, 5050 * K, 1520 * K, 4880 * K);
  ctx.stroke();

  // cliffs: dark rock ridges with a lit edge
  for (const cl of map.cliffs) {
    ctx.beginPath();
    ctx.moveTo(cl.pts[0][0], cl.pts[0][1]);
    for (const [x, y] of cl.pts.slice(1)) ctx.lineTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = cl.w + 30;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.stroke();
    ctx.lineWidth = cl.w;
    ctx.strokeStyle = '#1b1822';
    ctx.stroke();
    ctx.lineWidth = cl.w * 0.35;
    ctx.strokeStyle = '#2d2838';
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(180,85,255,0.25)';
    ctx.stroke();
  }

  // siphon site pads
  for (const s of map.sites) {
    ctx.fillStyle = 'rgba(12,6,10,0.85)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, map.padRadius - 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,42,42,0.35)';
    ctx.lineWidth = 8;
    ctx.setLineDash([30, 20]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, map.padRadius - 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  return c;
}

function mulberry(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
