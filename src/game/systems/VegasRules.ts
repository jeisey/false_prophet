/**
 * Level 2's own rules, layered on top of the shared ones:
 *  - ghost traffic: the highway is the fast lane until something uses it
 *  - slot shrines: one free spin each; the reels decide what it costs
 *  - desert wind: gusts lean on the band, the small enemies and every shot
 *  - quicksand: slows like the island's bog, and also pulls
 * None of it reaches inside the sealed arena.
 */
import Phaser from 'phaser';
import { BAND } from '../../data/band';
import { VEGAS_RULES as R } from '../../data/vegas';
import { T } from '../art/atlas';
import type { Enemy } from '../enemies/Enemy';
import { INV_RES, setFrame } from '../sceneUtil';
import type { GameScene, StageRules } from '../scenes/GameScene';
import { T_BOG } from '../world/Terrain';
import { DEPTH } from './Fx';
import { buildPath, nearestOnPath, pointOnPath, rollSlot, type RoadPath, type SpinResult } from './vegasMath';

/** Impulse per second that settles at 1 unit/s given each system's drag. */
const BAND_DRAG = -Math.log(0.001);
const ENEMY_DRAG = -Math.log(0.02);

interface Car {
  road: RoadPath;
  dir: 1 | -1;
  lane: number;
  s: number;
  from: number;
  to: number;
  warnT: number;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  hit: Set<number>;
  hitPlayer: boolean;
  passed: boolean;
}

const REEL: Record<SpinResult, number> = { sevens: 0, cherries: 1, skulls: 2, bells: 3 };

interface Shrine {
  x: number;
  y: number;
  used: boolean;
  spinT: number;
  shown: number;
  result: SpinResult;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  reels: Phaser.GameObjects.Image[];
}

export class VegasRules implements StageRules {
  private roads: RoadPath[];
  private cars: Car[] = [];
  private lanes: Phaser.GameObjects.Graphics;
  private dust: Phaser.GameObjects.Graphics;
  private shrines: Shrine[] = [];
  private nextCar = R.traffic.firstAt;
  private nextGust = R.wind.firstAt;
  private gust: { t: number; angle: number; push: number } | null = null;
  private streaks: { u: number; v: number; len: number; k: number }[] = [];
  private tmp: Enemy[] = [];
  private toldTraffic = false;
  private toldSand = false;
  private toldWind = false;
  private sandT = 0;
  private time = 0;
  /** Debug/test counters. */
  readonly stats = { cars: 0, gusts: 0, spins: 0, roadkill: 0 };

  constructor(private gs: GameScene) {
    const { map } = gs.stage;
    this.roads = map.roads.map((r) => buildPath(r.pts));
    this.lanes = gs.add.graphics().setDepth(DEPTH.telegraph);
    this.dust = gs.add.graphics().setDepth(DEPTH.fx + 1);
    for (let i = 0; i < 34; i++) this.streaks.push({ u: Math.random(), v: Math.random(), len: 40 + Math.random() * 120, k: 0.7 + Math.random() * 0.8 });
    for (const [x, y] of map.slots) this.shrines.push(this.buildShrine(x, y));
  }

  private get outside(): boolean {
    const L = this.gs.band.leader;
    const { finale } = this.gs.stage.map;
    return Math.hypot(L.x - finale.x, L.y - finale.y) > finale.barrierRadius + 40;
  }

  update(dt: number): void {
    this.time += dt;
    this.updateTraffic(dt);
    this.updateShrines(dt);
    this.updateWind(dt);
    this.updateSand(dt);
  }

  onBeat(beat: number): void {
    const { gs } = this;
    for (const c of this.cars) if (c.warnT > 0) gs.audio('tick', { volume: 0.35, rate: beat % 2 ? 1.1 : 1.5 });
  }

  /** 9:30: the wind stays up, the traffic doubles and every shrine relights. */
  onSurge(): void {
    this.nextCar = Math.min(this.nextCar, this.gs.run.elapsed + 4);
    this.nextGust = Math.min(this.nextGust, this.gs.run.elapsed + 9);
    for (const s of this.shrines) if (s.used && s.spinT <= 0) this.light(s, true);
  }

  destroy(): void {
    for (const c of this.cars) {
      c.sprite.destroy();
      c.glow.destroy();
    }
    this.cars = [];
    this.lanes.destroy();
    this.dust.destroy();
  }

  // ------------------------------------------------------------------ traffic

  private updateTraffic(dt: number): void {
    const { gs } = this;
    const run = gs.run;
    if (run.elapsed >= this.nextCar) {
      const every = run.surgeTriggered ? R.traffic.surgeInterval : R.traffic.interval;
      if (this.outside && this.sendTraffic(run.surgeTriggered && Math.random() < 0.6 ? 2 : 1)) {
        this.nextCar = run.elapsed + every[0] + Math.random() * (every[1] - every[0]);
      } else this.nextCar = run.elapsed + 3;
    }
    this.lanes.clear();
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      if (c.warnT > 0) {
        c.warnT -= dt;
        this.drawWarning(c);
        if (c.warnT <= 0) {
          c.sprite.setVisible(true);
          c.glow.setVisible(true);
          gs.audio('boom', { volume: 0.35, rate: 1.5 });
        }
        continue;
      }
      this.drive(c, dt);
      if ((c.dir > 0 && c.s >= c.to) || (c.dir < 0 && c.s <= c.to)) {
        c.sprite.destroy();
        c.glow.destroy();
        this.cars.splice(i, 1);
      }
    }
  }

  /** Send ghost cars down the road nearest the band. False when none is close. */
  sendTraffic(count: number): boolean {
    const { gs } = this;
    const L = gs.band.leader;
    let road: RoadPath | null = null;
    let near = { s: 0, dist: 620 };
    for (const r of this.roads) {
      const n = nearestOnPath(r, L.x, L.y);
      if (n.dist < near.dist) {
        near = n;
        road = r;
      }
    }
    if (!road) return false;
    const first = Math.random() < 0.5 ? 1 : -1;
    const warn = gs.beat.beatDur * R.traffic.warnBeats;
    for (let i = 0; i < count; i++) {
      const dir = (i ? -first : first) as 1 | -1;
      // everyone keeps right, so the other lane is always the safe one (until the surge)
      const lane = dir * 52;
      const from = Math.max(0, Math.min(road.length, near.s - dir * 1000));
      const to = Math.max(0, Math.min(road.length, near.s + dir * 1100));
      const p = pointOnPath(road, from, lane);
      const sprite = gs.add.image(p.x, p.y, ...T(`fx_ghostcar_${i % 2}`)).setScale(INV_RES).setVisible(false);
      const glow = gs.add.image(p.x, p.y, ...T('fx_glow')).setTint(i % 2 ? 0xff7ae0 : 0x6af0ff).setBlendMode(Phaser.BlendModes.ADD).setScale(5 * INV_RES).setAlpha(0.4).setVisible(false);
      this.cars.push({ road, dir, lane, s: from, from, to, warnT: warn * (1 + i), sprite, glow, hit: new Set(), hitPlayer: false, passed: false });
      this.stats.cars++;
    }
    gs.audio('brass', { volume: 0.4, rate: 0.55 });
    if (!this.toldTraffic) {
      this.toldTraffic = true;
      gs.hud()?.say(BAND[L.id].name, 'Headlights. No car. OFF THE ROAD!', BAND[L.id].colorCss);
    }
    return true;
  }

  private drawWarning(c: Car): void {
    const g = this.lanes;
    const total = this.gs.beat.beatDur * R.traffic.warnBeats;
    const k = 1 - Math.max(0, Math.min(1, c.warnT / total));
    if (c.warnT > total) return; // the second car's own bar has not started yet
    const pulse = 0.35 + 0.65 * this.gs.beat.pulse(4);
    const half = R.traffic.halfWidth;
    const step = 46;
    const span = Math.abs(c.to - c.from);
    const head = span * k;
    for (let d = 0; d < span; d += step) {
      const a = pointOnPath(c.road, c.from + c.dir * d, c.lane);
      const b = pointOnPath(c.road, c.from + c.dir * Math.min(span, d + step * 0.55), c.lane);
      const nx = -Math.sin(a.angle) * half;
      const ny = Math.cos(a.angle) * half;
      const lit = d < head;
      // hatch + rails: readable without color
      g.fillStyle(0xff3a1a, (lit ? 0.3 : 0.1) * (0.6 + 0.4 * pulse));
      g.fillPoints([{ x: a.x - nx, y: a.y - ny }, { x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny }, { x: b.x - nx, y: b.y - ny }], true);
      g.lineStyle(3, lit ? 0xffe0a0 : 0xff5a3a, 0.35 + 0.5 * pulse);
      g.lineBetween(a.x - nx, a.y - ny, b.x - nx, b.y - ny);
      g.lineBetween(a.x + nx, a.y + ny, b.x + nx, b.y + ny);
    }
  }

  private drive(c: Car, dt: number): void {
    const { gs } = this;
    const step = R.traffic.speed * dt;
    c.s += c.dir * step;
    const p = pointOnPath(c.road, c.s, c.lane);
    const heading = p.angle + (c.dir < 0 ? Math.PI : 0);
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    c.sprite.setPosition(p.x, p.y).setRotation(heading + Math.PI / 2).setDepth(p.y + 30).setAlpha(0.75 + 0.25 * Math.sin(this.time * 40));
    c.glow.setPosition(p.x + cos * 40, p.y + sin * 40).setDepth(p.y + 29);
    // length of the car plus the ground covered this frame, so nothing tunnels
    const reach = 62 + step;
    const within = (x: number, y: number, pad: number) => {
      const dx = x - p.x;
      const dy = y - p.y;
      const f = dx * cos + dy * sin;
      return f > -reach - pad && f < 62 + pad && Math.abs(-dx * sin + dy * cos) < R.traffic.halfWidth * 0.78 + pad;
    };
    const L = gs.band.leader;
    const d = Math.hypot(L.x - p.x, L.y - p.y);
    if (!c.passed && d < 260) {
      c.passed = true;
      gs.audio('graze', { volume: 0.6, rate: 0.45 });
      gs.fx.shake(0.006, 260);
    }
    if (!c.hitPlayer && within(L.x, L.y, 8)) {
      c.hitPlayer = true;
      if (gs.hurtPlayer(R.traffic.playerDamage * gs.enemies.dmgScale(), p.x, p.y, 'traffic')) gs.band.shove(cos * 520, sin * 520);
    }
    gs.enemies.queryRadius(p.x, p.y, 130 + step, this.tmp);
    for (const e of this.tmp.slice()) {
      if (!e.active || c.hit.has(e.id) || e.kind === 'structure' || !within(e.x, e.y, e.radius * 0.7)) continue;
      c.hit.add(e.id);
      const before = this.gs.run.stats.kills;
      gs.combat.damageEnemy(e, R.traffic.enemyDamage * gs.enemies.hpScale(), null, { noCrit: true, noOctave: true, kx: cos, ky: sin, knock: 520 });
      gs.fx.sparks(e.x, e.y - 10, 0xfff0b0, 5);
      this.stats.roadkill += this.gs.run.stats.kills - before;
    }
  }

  // ------------------------------------------------------------------ slot shrines

  private buildShrine(x: number, y: number): Shrine {
    const { gs } = this;
    const glow = gs.add.image(x, y - 40, ...T('fx_glow')).setTint(0xffcf3a).setBlendMode(Phaser.BlendModes.ADD).setScale(2.6 * INV_RES).setAlpha(0.35).setDepth(y - 1);
    gs.fx.addPulser(glow, 0.4, 0.12);
    const sprite = gs.add.image(x, y, ...T('lm_slot')).setOrigin(0.5, 0.95).setScale(INV_RES).setDepth(y);
    const reels = [0, 1, 2].map((i) => gs.add.image(x + (i - 1) * 14 - 3, y - 52.7, ...T(`reel_${i}`)).setScale(INV_RES).setDepth(y + 1));
    return { x, y, used: false, spinT: 0, shown: 0, result: 'cherries', sprite, glow, reels };
  }

  private light(s: Shrine, on: boolean): void {
    s.used = !on;
    setFrame(s.sprite, on ? 'lm_slot' : 'lm_slot_off');
    s.glow.setVisible(on);
    for (const r of s.reels) r.setAlpha(on ? 1 : 0.45);
  }

  private updateShrines(dt: number): void {
    const { gs } = this;
    const L = gs.band.leader;
    for (const s of this.shrines) {
      if (s.spinT > 0) {
        s.spinT -= dt;
        const k = 1 - s.spinT / R.slots.spinSeconds;
        const stops = Math.min(3, Math.floor(k * 3.4));
        for (let i = 0; i < 3; i++) setFrame(s.reels[i], `reel_${i < stops ? REEL[s.result] : Math.floor(Math.random() * 4)}`);
        if (stops > s.shown) {
          s.shown = stops;
          gs.audio('tick', { volume: 0.5, rate: 0.9 + stops * 0.25 });
          gs.fx.ring(s.x, s.y - 50, 0xffcf3a, 8, 40, 0.2);
        }
        if (s.spinT <= 0) {
          for (const r of s.reels) setFrame(r, `reel_${REEL[s.result]}`);
          this.payOut(s);
          this.light(s, false);
        }
        continue;
      }
      if (s.used || !this.outside) continue;
      if ((L.x - s.x) ** 2 + (L.y - s.y) ** 2 < R.slots.radius ** 2) this.spin(s);
    }
  }

  private spin(s: Shrine): void {
    const { gs } = this;
    s.spinT = R.slots.spinSeconds;
    s.shown = 0;
    s.result = rollSlot(Math.random(), gs.run.hp / gs.run.maxHp);
    this.stats.spins++;
    gs.audio('gate', { volume: 0.4, rate: 1.4 });
    gs.fx.floatText(s.x, s.y - 118, 'ONE SPIN', '#ffe28a', 20, 1.1);
  }

  private payOut(s: Shrine): void {
    const { gs } = this;
    const run = gs.run;
    const cry = (text: string, color: string) => gs.fx.floatText(s.x, s.y - 122, text, color, 26, 1.7);
    gs.fx.ring(s.x, s.y - 40, 0xffcf3a, 10, 120, 0.4, 'fx_ring_thick');
    switch (s.result) {
      case 'cherries':
        cry('CHERRIES', '#ff7a9a');
        run.heal(run.maxHp * 0.25);
        gs.pickups.drop('water', s.x - 26, s.y + 26);
        gs.audio('heal', { volume: 0.6 });
        break;
      case 'sevens':
        cry('777 — PAID IN FULL', '#ffe28a');
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          gs.pickups.dropXp(s.x + Math.cos(a) * 58, s.y + 14 + Math.sin(a) * 42, 4 + Math.floor(run.elapsed / 150));
        }
        gs.pickups.drop('gear', s.x, s.y + 40);
        gs.audio('levelUp', { volume: 0.45, rate: 1.2 });
        break;
      case 'bells':
        cry('ENCORE — SOLO READY', '#9fe7ff');
        run.refundSolo(999);
        if (run.breakdownUnlocked) run.addBreakdown(0.35);
        gs.audio('solo', { volume: 0.4, rate: 1.2 });
        break;
      case 'skulls': {
        cry('THE HOUSE COLLECTS', '#ff5a5a');
        gs.audio('roar', { volume: 0.45, rate: 1.3 });
        gs.fx.shake(0.006, 260);
        gs.director.waveAround(s.x, s.y, ['chip', 'chip', 'dice'], 8 + Math.min(6, Math.floor(run.elapsed / 120)), 210);
        // the collector carries the takings: an elite always drops well
        gs.enemies.spawn(run.elapsed > 240 ? 'bandit' : 'dice', s.x, s.y + 70, { elite: true, hpMul: 0.7 });
        break;
      }
    }
  }

  // ------------------------------------------------------------------ wind

  private updateWind(dt: number): void {
    const { gs } = this;
    const run = gs.run;
    const w = R.wind;
    if (!this.gust && run.elapsed >= this.nextGust) {
      if (!this.outside) this.nextGust = run.elapsed + 6;
      else this.startGust();
    }
    this.dust.clear();
    const g = this.gust;
    if (!g) return;
    g.t += dt;
    const total = w.warn + w.seconds;
    if (g.t >= total || !this.outside) {
      this.gust = null;
      this.nextGust = run.elapsed + (w.interval[0] + Math.random() * (w.interval[1] - w.interval[0])) * (run.surgeTriggered ? 0.6 : 1);
      return;
    }
    // ramps in over the warning, eases out at the end
    const level = g.t < w.warn ? (g.t / w.warn) * 0.35 : Math.min(1, (total - g.t) / 0.8);
    this.drawDust(dt, g.angle, level);
    if (g.t < w.warn) return;
    const vx = Math.cos(g.angle) * g.push * level;
    const vy = Math.sin(g.angle) * g.push * level;
    gs.band.shove(vx * BAND_DRAG * dt, vy * BAND_DRAG * dt);
    for (const e of gs.enemies.list) {
      if (!e.active || !e.def) continue;
      const k = (1 - e.mass) * (e.kind === 'tumble' ? 2.6 : 1.1) * ENEMY_DRAG * dt;
      e.kx += vx * k;
      e.ky += vy * k;
    }
    for (const s of gs.shots.enemy) {
      if (!s.active || s.orbitOwner) continue;
      s.vx += vx * 0.9 * dt;
      s.vy += vy * 0.9 * dt;
    }
    for (const p of gs.pickups.list) {
      if (!p.active || p.magnet || p.kind !== 'xp') continue;
      const nx = p.x + vx * 0.5 * dt;
      const ny = p.y + vy * 0.5 * dt;
      if (!gs.terrain.isWalkable(nx, ny)) continue;
      p.x = nx;
      p.y = ny;
    }
  }

  startGust(): void {
    const { gs } = this;
    const angle = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.9;
    this.gust = { t: 0, angle, push: gs.run.surgeTriggered ? R.wind.surgePush : R.wind.push };
    this.stats.gusts++;
    gs.audio('siphonBreak', { volume: 0.2, rate: 0.35 });
    if (!this.toldWind) {
      this.toldWind = true;
      gs.hud()?.toast('DESERT WIND — it moves everything', '#ffcf9a', 3);
    }
  }

  private drawDust(dt: number, angle: number, level: number): void {
    const view = this.gs.cameras.main.worldView;
    const g = this.dust;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const s of this.streaks) {
      s.u = (s.u + (cos * 760 * s.k * dt) / view.width + 1) % 1;
      s.v = (s.v + (sin * 760 * s.k * dt) / view.height + 1) % 1;
      const x = view.x + s.u * (view.width + 160) - 80;
      const y = view.y + s.v * (view.height + 160) - 80;
      g.lineStyle(1.5 + s.k, s.k > 1.1 ? 0xffd8b0 : 0xc99a7a, 0.34 * level);
      g.lineBetween(x, y, x - cos * s.len * s.k, y - sin * s.len * s.k);
    }
  }

  // ------------------------------------------------------------------ quicksand

  private updateSand(dt: number): void {
    const { gs } = this;
    const L = gs.band.leader;
    if (gs.terrain.typeAt(L.x, L.y) !== T_BOG) {
      this.sandT = 0;
      return;
    }
    const pits = gs.stage.map.water.filter((w) => w.kind === 'bog');
    let best = pits[0];
    let bd = Infinity;
    for (const w of pits) {
      const d = Math.hypot(w.x - L.x, w.y - L.y);
      if (d < bd) {
        bd = d;
        best = w;
      }
    }
    if (!best) return;
    if (bd > 12) gs.band.shove(((best.x - L.x) / bd) * R.sinkPull * BAND_DRAG * dt, ((best.y - L.y) / bd) * R.sinkPull * BAND_DRAG * dt);
    this.sandT -= dt;
    if (this.sandT <= 0) {
      this.sandT = 0.55;
      gs.fx.ring(best.x, best.y, 0xc99a7a, best.rx * 0.8, 14, 0.6, 'fx_ring', 0.35, DEPTH.groundDecal + 2);
    }
    if (!this.toldSand) {
      this.toldSand = true;
      gs.hud()?.say(BAND[L.id].name, 'Quicksand. The desert has QUICKSAND now?', BAND[L.id].colorCss);
    }
  }
}
