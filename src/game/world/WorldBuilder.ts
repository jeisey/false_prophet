/**
 * Builds a stage's visual layer: painted ground, grain overlay, region decor,
 * landmarks, signs, torches and the finale's barrier ring.
 */
import Phaser from 'phaser';
import type { MapDef } from '../../data/map';
import type { StageDef, StageId } from '../../data/stages';
import { BUS } from '../../data/vegas';
import { T } from '../art/atlas';
import { INV_RES, FONT, img, txt } from '../sceneUtil';
import { DEPTH, type Fx } from '../systems/Fx';
import { GROUND_SCALE, paintGround } from './paintGround';
import { stageLook } from './stageLook';
import { pointInPoly, type Terrain } from './Terrain';

export interface WorldVisuals {
  decor: Phaser.GameObjects.Image[];
  grain: Phaser.GameObjects.TileSprite;
  barrierPillars: Phaser.GameObjects.Image[];
  gatePillars: Phaser.GameObjects.Image[];
  barrierGlow: Phaser.GameObjects.Graphics;
  /** The finale landmark (level 1's spire, level 2's casino). */
  spire: Phaser.GameObjects.Image;
  signs: { x: number; y: number; text: string; style: string; shown: boolean }[];
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Only the current stage's ground is kept on the GPU. */
let paintedStage: StageId | null = null;

function groundTexture(scene: Phaser.Scene, stage: StageDef): string {
  const { textures } = scene;
  if (textures.exists('basemap')) {
    if (paintedStage === stage.id) return 'basemap';
    textures.remove('basemap');
  }
  textures.addCanvas('basemap', paintGround(stage.id, stage.map));
  paintedStage = stage.id;
  return 'basemap';
}

export function buildWorld(scene: Phaser.Scene, stage: StageDef, terrain: Terrain, fx: Fx): WorldVisuals {
  const { map } = stage;
  const { finale, start } = map;
  const look = stageLook(stage.id);
  const flatKinds = new Set(look.flat);
  scene.add.image(0, 0, groundTexture(scene, stage)).setOrigin(0).setScale(GROUND_SCALE).setDepth(DEPTH.ground);
  const grain = scene.add
    .tileSprite(0, 0, 10, 10, 'grain')
    .setOrigin(0)
    .setScrollFactor(0)
    .setDepth(DEPTH.ground + 1)
    .setAlpha(0.9);

  const decor: Phaser.GameObjects.Image[] = [];
  const r = rng(1337);
  const keepClear = (x: number, y: number) => {
    if (Math.hypot(x - start.x, y - start.y) < 200) return true;
    if (Math.hypot(x - finale.x, y - finale.y) < finale.barrierRadius + 80) return true;
    for (const s of map.sites) if (Math.hypot(x - s.x, y - s.y) < map.padRadius + 20) return true;
    for (const s of map.solids) if (Math.hypot(x - s.x, y - s.y) < s.r + 40) return true;
    for (const [sx, sy] of map.slots) if (Math.hypot(x - sx, y - sy) < 90) return true;
    const i = terrain.cellIndex(x, y);
    return i < 0 || terrain.trailDist[i] < 70;
  };
  for (const reg of map.regions) {
    const xs = reg.poly.map((p) => p[0]);
    const ys = reg.poly.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const area = (maxX - minX) * (maxY - minY) * 0.7;
    for (const dd of reg.decor) {
      const count = Math.round((area / 100000) * dd.density);
      for (let k = 0; k < count; k++) {
        let placed = false;
        for (let tries = 0; tries < 6 && !placed; tries++) {
          const x = minX + r() * (maxX - minX);
          const y = minY + r() * (maxY - minY);
          if (!pointInPoly(x, y, reg.poly) || !terrain.isWalkable(x, y) || keepClear(x, y)) continue;
          if (terrain.regionAt(x, y) !== reg.id) continue;
          const v = Math.floor(r() * (look.variants[dd.kind] ?? 1));
          const key = `d_${dd.kind}_${v}`;
          const flat = flatKinds.has(dd.kind);
          const im = scene.add.image(x, y, ...T(key)).setOrigin(0.5, flat ? 0.5 : 0.95);
          const sc = (0.85 + r() * 0.4) * INV_RES;
          im.setScale(r() < 0.5 && !look.noFlip.includes(dd.kind) ? -sc : sc, sc);
          im.setDepth(flat ? DEPTH.groundDecal : y);
          if (flat) im.setAlpha(0.85);
          decor.push(im);
          const glow = look.glowing[dd.kind];
          if (glow !== undefined) {
            const g = scene.add.image(x, y - (flat ? 0 : 30), ...T('fx_glow')).setTint(glow).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.18).setScale(1.3 * INV_RES).setDepth(DEPTH.groundDecal + 1);
            decor.push(g);
            fx.addPulser(g, 0.3, 0.12, dd.kind === 'obelisk');
          }
          placed = true;
        }
      }
    }
  }

  if (stage.id === 'vegas') busWreck(scene, map, terrain, fx, decor);
  else planeWreck(scene, map, terrain, fx, decor);

  // torches around each rescue site (pulse on the beat)
  for (const s of map.sites) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      const x = s.x + Math.cos(a) * (map.padRadius - 40);
      const y = s.y + Math.sin(a) * (map.padRadius - 60);
      decor.push(scene.add.image(x, y, ...T(look.torch.key)).setOrigin(0.5, 0.95).setScale(INV_RES).setDepth(y));
      const g = scene.add.image(x, y + look.torch.dy, ...T('fx_glow')).setTint(look.torch.tint).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2 * INV_RES).setAlpha(0.3).setDepth(y + 1);
      fx.addPulser(g, 0.5, 0.25);
      decor.push(g);
    }
  }

  // --- the finale landmark + barrier ring
  const spire = scene.add.image(finale.x, finale.y - 20, ...T(look.finaleArt)).setOrigin(0.5, 0.93).setScale(look.finaleScale * INV_RES).setDepth(finale.y - 20);
  const eye = scene.add.image(finale.x, finale.y + look.eye.dy, ...T('fx_glow')).setTint(look.eye.tint).setBlendMode(Phaser.BlendModes.ADD).setScale(look.eye.scale * INV_RES).setAlpha(0.4).setDepth(finale.y);
  fx.addPulser(eye, 0.5, 0.2, true);
  const barrierPillars: Phaser.GameObjects.Image[] = [];
  const gatePillars: Phaser.GameObjects.Image[] = [];
  const n = 44;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const x = finale.x + Math.cos(a) * finale.barrierRadius;
    const y = finale.y + Math.sin(a) * finale.barrierRadius;
    let da = a - finale.gateAngle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const p = scene.add.image(x, y, ...T(look.pillar)).setOrigin(0.5, 0.95).setScale(INV_RES).setDepth(y);
    if (Math.abs(da) < finale.gateHalfWidth) gatePillars.push(p);
    else barrierPillars.push(p);
  }
  const barrierGlow = scene.add.graphics().setDepth(DEPTH.telegraph - 1);

  // --- signs
  const signs: WorldVisuals['signs'] = [];
  for (const s of map.signs) {
    if (s.style === 'region') {
      scene.add.image(s.x, s.y, ...T(look.sign.key)).setOrigin(0.5, 0.95).setScale(INV_RES).setDepth(s.y);
      const label = txt(scene, s.x, s.y + look.sign.textDy, s.text, { fontFamily: FONT.brush, fontSize: s.text.length > 12 ? '15px' : '19px', color: look.sign.color, stroke: '#07060a', strokeThickness: 4 })
        .setOrigin(0.5)
        .setDepth(s.y + 1)
        .setAngle(look.sign.angle);
      decor.push(label as unknown as Phaser.GameObjects.Image);
    } else {
      scene.add.image(s.x, s.y, ...T(s.style === 'alien' ? look.plaque : look.note)).setOrigin(0.5, 0.95).setScale(INV_RES).setDepth(s.y);
    }
    signs.push({ ...s, shown: false });
  }

  return { decor, grain, barrierPillars, gatePillars, barrierGlow, spire, signs };
}

function burning(scene: Phaser.Scene, fx: Fx, decor: Phaser.GameObjects.Image[], x: number, y: number, tint = 0xff6a1f): void {
  const fire = img(scene, x, y - 20, 'fx_glow').setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(2.4 * INV_RES).setAlpha(0.35).setDepth(y + 1);
  fx.addPulser(fire, 0.3, 0.15);
  decor.push(fire);
}

/** Level 1: the plane, burning on the beach, and the gear it was carrying. */
function planeWreck(scene: Phaser.Scene, map: MapDef, terrain: Terrain, fx: Fx, decor: Phaser.GameObjects.Image[]): void {
  const K = map.scale;
  const { start } = map;
  const fus = scene.add.image(1470 * K, 4930 * K, ...T('lm_fuselage')).setOrigin(0.5, 0.75).setScale(INV_RES * 1.15).setDepth(4930 * K);
  const wing = scene.add.image(2150 * K, 4960 * K, ...T('lm_wing')).setOrigin(0.5, 0.7).setScale(INV_RES).setDepth(4960 * K).setAngle(8);
  decor.push(fus, wing);
  for (const [a, b] of [[1340, 4990], [1620, 4800], [2250, 4900]]) {
    burning(scene, fx, decor, a * K, b * K);
    decor.push(scene.add.image(a * K, b * K, ...T('d_barrel_0')).setOrigin(0.5, 0.95).setScale(INV_RES).setDepth(b * K));
  }
  // scattered stage gear around the wreck
  const gear = rng(99);
  for (let i = 0; i < 16; i++) {
    const x = (1200 + gear() * 1200) * K;
    const y = (4700 + gear() * 500) * K;
    if (!terrain.isWalkable(x, y) || Math.hypot(x - start.x, y - start.y) < 120) continue;
    const kind = ['d_amp_0', 'd_amp_1', 'd_luggage_0', 'd_luggage_1', 'd_debris_1'][Math.floor(gear() * 5)];
    decor.push(scene.add.image(x, y, ...T(kind)).setOrigin(0.5, 0.9).setScale(INV_RES).setDepth(y));
  }
}

/** Level 2: the tour bus on its side, plus the landmarks that orient the hub. */
function busWreck(scene: Phaser.Scene, map: MapDef, terrain: Terrain, fx: Fx, decor: Phaser.GameObjects.Image[]): void {
  const K = map.scale;
  const { start } = map;
  decor.push(scene.add.image(BUS.x, BUS.y + 20, ...T('lm_bus')).setOrigin(0.5, 0.75).setScale(INV_RES * 1.1).setDepth(BUS.y + 20));
  burning(scene, fx, decor, BUS.x + 150, BUS.y + 26);
  burning(scene, fx, decor, BUS.x - 120, BUS.y + 40, 0xff3ad0);
  // the trailer burst open
  const gear = rng(4242);
  for (let i = 0; i < 18; i++) {
    const a = gear() * Math.PI * 2;
    const d = 150 + gear() * 330;
    const x = BUS.x + Math.cos(a) * d * 1.2;
    const y = BUS.y + Math.sin(a) * d;
    if (!terrain.isWalkable(x, y) || terrain.trailDist[terrain.cellIndex(x, y)] < 40 || Math.hypot(x - start.x, y - start.y) < 90) continue;
    const kind = ['d_amp_0', 'd_amp_1', 'd_luggage_0', 'd_luggage_1', 'd_tires_0'][Math.floor(gear() * 5)];
    decor.push(scene.add.image(x, y, ...T(kind)).setOrigin(0.5, 0.9).setScale(INV_RES).setDepth(y));
  }
  // big silhouettes that tell the four spokes apart from a distance
  const marks: [string, number, number, number, number][] = [
    ['lm_welcome', 2030, 2560, 1, 0xffcf3a],
    ['lm_ferris', 780, 3560, 1.15, 0xff3ad0],
    ['lm_motel', 3960, 2310, 1.05, 0x2fe6ff],
    ['lm_ribs', 430, 2540, 1, 0],
  ];
  for (const [key, x, y, sc, glow] of marks) {
    const px = x * K;
    const py = y * K;
    decor.push(scene.add.image(px, py, ...T(key)).setOrigin(0.5, 0.95).setScale(INV_RES * sc).setDepth(py));
    if (!glow) continue;
    const g = scene.add.image(px, py - 120, ...T('fx_glow')).setTint(glow).setBlendMode(Phaser.BlendModes.ADD).setScale(6 * INV_RES).setAlpha(0.2).setDepth(py + 1);
    fx.addPulser(g, 0.35, 0.1, true);
    decor.push(g);
  }
}
