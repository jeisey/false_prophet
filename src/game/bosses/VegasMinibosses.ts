/**
 * Level 2's guardians. Same contract as the island's (every hit is warned at
 * least one beat ahead, everything runs on the master grid) with four fights
 * that each move differently:
 *   LOAN SHARK   hunts under the sand; every eruption pays more interest
 *   SNAKE EYES   a long body that never stops moving; strikes come in pairs
 *   SLIM VOLTAGE a duel: watch him aim, move on the draw
 *   THE WHEEL    spins to choose its attack in front of you
 */
import Phaser from 'phaser';
import { MINIBOSSES, type VegasMiniboss } from '../../data/enemies';
import { MINIBOSS_LINES } from '../../data/lore';
import { T } from '../art/atlas';
import type { Brain, Enemy } from '../enemies/Enemy';
import { INV_RES, setFrame } from '../sceneUtil';
import type { GameScene } from '../scenes/GameScene';
import { DEPTH } from '../systems/Fx';
import type { Telegraph } from '../systems/Telegraphs';

type Pattern = { name: string; beats: number };

const RED = 0xff3a1a;
const HOME_RANGE = 400;
const SEGMENTS = 11;
const SEG_GAP = 27;

const PATTERNS: Record<VegasMiniboss, Pattern[]> = {
  loanshark: [
    { name: 'pitch', beats: 8 }, { name: 'dive', beats: 2 }, { name: 'stalk', beats: 6 }, { name: 'erupt', beats: 4 },
    { name: 'rest', beats: 4 }, { name: 'dive', beats: 2 }, { name: 'stalk', beats: 4 }, { name: 'erupt', beats: 4 }, { name: 'rest', beats: 6 },
  ],
  snakeeyes: [
    { name: 'spit', beats: 8 }, { name: 'strike', beats: 4 }, { name: 'strike', beats: 4 }, { name: 'rest', beats: 4 },
    { name: 'rattle', beats: 8 }, { name: 'coil', beats: 8 }, { name: 'rest', beats: 4 },
  ],
  slim: [
    { name: 'hip', beats: 8 }, { name: 'draw', beats: 4 }, { name: 'draw', beats: 4 }, { name: 'rest', beats: 2 },
    { name: 'blackout', beats: 4 }, { name: 'lasso', beats: 4 }, { name: 'fan', beats: 4 }, { name: 'rest', beats: 4 },
  ],
  wheel: [{ name: 'spin', beats: 4 }, { name: 'result', beats: 10 }, { name: 'rest', beats: 4 }],
};

function angDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class VegasMinibossBrain implements Brain {
  private patterns: Pattern[];
  private pi = 0;
  private pb = 0;
  private started = false;
  private aim = 0;
  private aimTele: Telegraph | null = null;
  private dash: { len: number; angle: number; speed: number; bounces: number } | null = null;
  /** LOAN SHARK */
  private under = false;
  private interest = 0;
  private strikeAt: { x: number; y: number } | null = null;
  /** SNAKE EYES */
  private segs: Phaser.GameObjects.Image[] = [];
  private trail: { x: number; y: number }[] = [];
  private coil: { x: number; y: number } | null = null;
  private heading = 0;
  private turn = 0;
  /** SLIM VOLTAGE */
  private strafe = 1;
  private dark = false;
  /** THE WHEEL */
  private disc: Phaser.GameObjects.Image | null = null;
  private face: Phaser.GameObjects.Image | null = null;
  private spinV = 0.6;
  private wedge: 'red' | 'black' | 'zero' = 'red';
  private beams: { a: number; w: number; t: number; warn: number; dur: number } | null = null;
  private g: Phaser.GameObjects.Graphics;

  constructor(
    private gs: GameScene,
    readonly kind: VegasMiniboss,
    private homeX: number,
    private homeY: number,
    private onDefeat: () => void,
  ) {
    this.patterns = PATTERNS[kind];
    this.g = gs.add.graphics().setDepth(DEPTH.telegraph + 1);
  }

  static spawn(gs: GameScene, kind: VegasMiniboss, x: number, y: number, rescued: number, onDefeat: () => void): Enemy | null {
    const def = MINIBOSSES[kind];
    const brain = new VegasMinibossBrain(gs, kind, x, y, onDefeat);
    const hp = Math.round(def.hp * (1 + 0.35 * rescued) * (1 + gs.run.elapsed / 60 / 45));
    const originY = { loanshark: 0.86, snakeeyes: 0.7, slim: 0.94, wheel: 0.93 }[kind];
    const e = gs.enemies.spawnCustom(`b_${kind}`, x, y, hp, def.radius, brain, { kind: 'boss', frames: 2, originY, contact: def.contactDamage, mass: 0.97 });
    if (!e) {
      brain.g.destroy();
      return null;
    }
    e.speed = def.speed;
    e.gore = def.color;
    e.label = def.name;
    e.d.spawnT = 0;
    e.sprite.setScale(0.01);
    brain.dress(e);
    gs.hud()?.bossCard(def.name, def.title);
    gs.fx.floatText(x, y - 130, MINIBOSS_LINES[kind] ?? '', '#efe4cc', 18, 2.2);
    gs.audio('roar', { volume: 0.7, rate: 1.1 });
    gs.fx.ring(x, y, def.color, 20, 220, 0.6, 'fx_ring_thick');
    gs.fx.shake(0.01, 400);
    return e;
  }

  /** Extra sprites that are part of the body. */
  private dress(e: Enemy): void {
    const { gs } = this;
    if (this.kind === 'snakeeyes') {
      for (let i = 0; i < SEGMENTS; i++) this.segs.push(gs.add.image(e.x, e.y, ...T(i === SEGMENTS - 1 ? 'b_snake_tail' : 'b_snake_seg')).setScale(INV_RES).setVisible(false));
      for (let i = 0; i < SEGMENTS * SEG_GAP; i++) this.trail.push({ x: e.x, y: e.y });
    }
    if (this.kind === 'wheel') {
      this.disc = gs.add.image(e.x, e.y, ...T('b_wheel_disc')).setScale(0.01);
      this.face = gs.add.image(e.x, e.y, ...T('b_wheel_face')).setScale(0.01);
    }
  }

  // ------------------------------------------------------------------ frame

  update(e: Enemy, dt: number): void {
    const { gs } = this;
    this.g.clear();
    if (!this.started) {
      e.d.spawnT += dt;
      const k = Math.min(1, e.d.spawnT / 0.8);
      const s = INV_RES * (0.2 + 0.8 * Phaser.Math.Easing.Back.Out(k));
      e.sprite.setScale(s);
      this.placeWheel(e, s);
      e.invulnerable = k < 1;
      if (k >= 1) {
        this.started = true;
        for (const seg of this.segs) seg.setVisible(true);
      }
      return;
    }
    e.sprite.setScale(INV_RES);
    const L = gs.band.leader;
    const dx = L.x - e.x;
    const dy = L.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const slow = gs.band.lowEndSlowAt(e.x, e.y) * (e.slowMul || 1);
    this.turn = 4.2 * dt;

    if (this.dash) this.runDash(e, dt, dist);
    else {
      const [mx, my] = this.steer(e, dx / dist, dy / dist, dist, slow);
      const p = gs.terrain.moveSimple(e.x, e.y, mx * dt, my * dt);
      e.x = p[0];
      e.y = p[1];
    }
    this.keepHome(e);

    // a locked-on aim line follows its target until the draw
    if (this.aimTele) {
      if (!this.aimTele.alive) this.aimTele = null;
      else {
        this.aimTele.x = e.x;
        this.aimTele.y = e.y;
        this.aimTele.angle = this.aim = Math.atan2(L.y - e.y, L.x - e.x);
      }
    }
    if (this.kind === 'snakeeyes') this.updateBody(e);
    if (this.kind === 'wheel') this.updateWheel(e, dt);
    if (this.kind === 'loanshark' && this.under && Math.random() < 0.5) gs.fx.sparks(e.x - dx * 0.05, e.y + 4, 0x9a6a7e, 1);
    e.sprite.setAlpha(this.dark ? 0.14 + Math.random() * 0.08 : 1);
  }

  /** Desired velocity. Each guardian has its own way of taking up space. */
  private steer(e: Enemy, ux: number, uy: number, dist: number, slow: number): [number, number] {
    const sp = e.speed * slow;
    const pattern = this.patterns[this.pi].name;
    const orbit = (r: number, tang: number, k: number): [number, number] => {
      const pull = Phaser.Math.Clamp((dist - r) / 60, -1, 1);
      return [(ux * pull - uy * tang) * sp * k, (uy * pull + ux * tang) * sp * k];
    };
    if (this.kind === 'loanshark') {
      if (this.strikeAt) {
        const dx = this.strikeAt.x - e.x;
        const dy = this.strikeAt.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        const v = Math.min(620, d * 9);
        return [(dx / d) * v, (dy / d) * v];
      }
      if (this.under) return orbit(195, 1, 3);
      return dist > 190 ? [ux * sp, uy * sp] : [0, 0];
    }
    if (this.kind === 'snakeeyes') {
      // never stops: turns toward a goal at a limited rate, so it draws curves
      const goal = this.coil
        ? Math.atan2(e.y - this.coil.y, e.x - this.coil.x) + Math.PI / 2 + Phaser.Math.Clamp((Math.hypot(e.x - this.coil.x, e.y - this.coil.y) - 165) / 80, -0.8, 0.8)
        : Math.atan2(uy, ux) + (dist > 260 ? 0.25 : dist < 150 ? 2 : 1.25);
      this.heading += Phaser.Math.Clamp(angDiff(goal, this.heading), -this.turn, this.turn);
      const k = pattern === 'rest' ? 1 : this.coil ? 3.4 : 1.8;
      const wave = Math.sin(this.gs.beat.beat * Math.PI) * 0.35;
      const nx = Math.cos(this.heading + wave) * sp * k;
      const ny = Math.sin(this.heading + wave) * sp * k;
      if (!this.gs.terrain.isWalkable(e.x + nx * 0.25, e.y + ny * 0.25)) this.heading += this.turn * 5;
      return [nx, ny];
    }
    if (this.kind === 'slim') {
      if (pattern === 'draw' || pattern === 'lasso') return [0, 0];
      return orbit(235, this.strafe, 1.1);
    }
    if (this.beams) return [0, 0];
    return dist > 200 ? [ux * sp, uy * sp] : dist < 120 ? [-ux * sp * 0.6, -uy * sp * 0.6] : [0, 0];
  }

  private runDash(e: Enemy, dt: number, dist: number): void {
    const { gs } = this;
    const d = this.dash!;
    const step = d.speed * dt;
    const nx = e.x + Math.cos(d.angle) * step;
    const ny = e.y + Math.sin(d.angle) * step;
    d.len -= step;
    if (gs.terrain.isWalkable(nx, ny)) {
      e.x = nx;
      e.y = ny;
    } else if (d.bounces > 0) {
      d.bounces--;
      const bx = !gs.terrain.isWalkable(nx, e.y);
      const by = !gs.terrain.isWalkable(e.x, ny);
      if (bx || !by) d.angle = Math.PI - d.angle;
      if (by) d.angle = -d.angle;
      gs.fx.shake(0.005, 120);
    } else d.len = 0;
    this.heading = d.angle;
    if (dist < e.radius + 16) gs.hurtPlayer(this.dmg(15), e.x, e.y, `boss:${this.kind}:dash`);
    if (Math.random() < 0.6) gs.fx.sparks(e.x, e.y, MINIBOSSES[this.kind].color, 1);
    if (d.len <= 0) this.dash = null;
  }

  private keepHome(e: Enemy): void {
    const hx = e.x - this.homeX;
    const hy = e.y - this.homeY;
    const hd = Math.hypot(hx, hy);
    if (hd <= HOME_RANGE) return;
    e.x = this.homeX + (hx / hd) * HOME_RANGE;
    e.y = this.homeY + (hy / hd) * HOME_RANGE;
    this.heading = Math.atan2(-hy, -hx);
  }

  private updateBody(e: Enemy): void {
    const { gs } = this;
    // resample the head's path at 1-unit steps so spacing ignores frame rate
    const last = this.trail[0];
    const d = Math.hypot(e.x - last.x, e.y - last.y);
    const n = Math.min(60, Math.floor(d));
    for (let i = 1; i <= n; i++) this.trail.unshift({ x: last.x + ((e.x - last.x) * i) / n, y: last.y + ((e.y - last.y) * i) / n });
    this.trail.length = Math.min(this.trail.length, SEGMENTS * SEG_GAP + 1);
    const L = gs.band.leader;
    for (let i = 0; i < this.segs.length; i++) {
      const p = this.trail[Math.min(this.trail.length - 1, (i + 1) * SEG_GAP)];
      const taper = 1.05 - (i / SEGMENTS) * 0.45;
      const seg = this.segs[i];
      seg.setPosition(p.x, p.y - 12).setDepth(p.y - 2).setScale(INV_RES * taper * (1 + 0.05 * Math.sin(gs.beat.beat * Math.PI * 2 - i * 0.7)));
      if (e.flashT > 0) seg.setTintFill(0xffffff);
      else seg.clearTint();
      if ((L.x - p.x) ** 2 + (L.y - p.y) ** 2 < (17 * taper + 11) ** 2) gs.hurtPlayer(this.dmg(8), p.x, p.y, 'boss:snake:body');
    }
  }

  private placeWheel(e: Enemy, scale: number): void {
    if (!this.disc || !this.face) return;
    const y = e.y - 82 * (scale / INV_RES);
    this.disc.setPosition(e.x, y).setScale(scale).setDepth(e.y + 1);
    this.face.setPosition(e.x, y).setScale(scale).setDepth(e.y + 2);
  }

  private updateWheel(e: Enemy, dt: number): void {
    const { gs } = this;
    this.placeWheel(e, INV_RES * (1 + 0.03 * gs.beat.pulse(4)));
    const rest = this.dash ? 14 * Math.sign(Math.cos(this.dash.angle) || 1) : 0.6;
    this.spinV += (rest - this.spinV) * Math.min(1, dt * (this.dash ? 10 : 1.6));
    this.disc?.setRotation(this.disc.rotation + this.spinV * dt);
    for (const im of [this.disc, this.face]) {
      if (!im) continue;
      if (e.flashT > 0) im.setTintFill(0xffffff);
      else im.clearTint();
    }
    const b = this.beams;
    if (!b) return;
    b.t += dt;
    const live = b.t >= b.warn;
    if (live) b.a += b.w * dt;
    const len = 330;
    const ox = e.x;
    const oy = e.y - 20;
    const L = gs.band.leader;
    for (let i = 0; i < 4; i++) {
      const a = b.a + (i * Math.PI) / 2;
      const x = ox + Math.cos(a) * len;
      const y = oy + Math.sin(a) * len;
      if (!live) {
        this.g.lineStyle(3, RED, 0.35 + 0.5 * gs.beat.pulse(4));
        this.g.lineBetween(ox, oy, x, y);
        continue;
      }
      this.g.lineStyle(20, 0xff2a4a, 0.28).lineBetween(ox, oy, x, y);
      this.g.lineStyle(8, 0xffcf3a, 0.9).lineBetween(ox, oy, x, y);
      this.g.lineStyle(3, 0xffffff, 1).lineBetween(ox, oy, x, y);
      const px = L.x - ox;
      const py = L.y - 6 - oy;
      const pd = Math.hypot(px, py);
      if (pd < len && Math.abs(angDiff(Math.atan2(py, px), a)) < 1 && Math.abs(Math.sin(angDiff(Math.atan2(py, px), a))) * pd < 17) gs.hurtPlayer(this.dmg(12), ox, oy, 'boss:wheel:beam');
    }
    if (b.t >= b.warn + b.dur) this.beams = null;
  }

  // ------------------------------------------------------------------ beats

  onBeat(e: Enemy): void {
    if (!this.started || this.dash) return;
    const pat = this.patterns[this.pi];
    this.run(e, pat.name, this.pb);
    this.pb++;
    if (this.pb >= pat.beats) {
      this.pb = 0;
      this.pi = (this.pi + 1) % this.patterns.length;
    }
  }

  onDeath(e: Enemy): void {
    const { gs } = this;
    const { color } = MINIBOSSES[this.kind];
    this.segs.forEach((s, i) => {
      gs.combat.after(i * 0.05, () => {
        gs.fx.death(s.x, s.y, color, false);
        s.destroy();
      });
    });
    this.segs = [];
    this.disc?.destroy();
    this.face?.destroy();
    this.g.destroy();
    e.extra?.setVisible(false);
    e.sprite.setAlpha(1);
    gs.fx.ring(e.x, e.y, color, 20, 260, 0.7, 'fx_ring_thick');
    gs.fx.death(e.x, e.y - 40, color, true);
    gs.fx.death(e.x + 30, e.y - 20, 0xffffff, true);
    gs.audio('killBig', { volume: 0.9 });
    gs.audio('boom', { volume: 0.6 });
    gs.fx.shake(0.014, 500);
    gs.hitStop(0.12);
    gs.pickups.dropXp(e.x, e.y, 30);
    gs.pickups.drop('water', e.x - 20, e.y);
    gs.pickups.drop('amp', e.x + 20, e.y);
    gs.run.recordKill(true);
    this.onDefeat();
  }

  private dmg(base: number): number {
    return base * this.gs.enemies.dmgScale();
  }

  /** Warned circle that lands `beats` later. */
  private slam(x: number, y: number, r: number, beats: number, dmg: number, color: number, src: string): void {
    const { gs } = this;
    const dur = gs.beat.beatDur * beats;
    gs.tele.add({ kind: 'circle', x, y, r, dur, color: RED });
    gs.combat.after(dur, () => {
      gs.fx.ring(x, y, color, 10, r + 8, 0.25, 'fx_ring_thick');
      gs.audio('kick', { volume: 0.5, rate: 0.8 });
      const L = gs.band.leader;
      if (Math.hypot(L.x - x, L.y - y) < r + 8) gs.hurtPlayer(this.dmg(dmg), x, y, src);
    });
  }

  private ringOf(kind: 'p_coin' | 'p_chip' | 'p_shard', x: number, y: number, n: number, speed: number, dmg: number, off = 0): void {
    for (let i = 0; i < n; i++) this.gs.shots.fireEnemy(kind, x, y, off + (i / n) * Math.PI * 2, speed, this.dmg(dmg), { life: 3.4 });
  }

  private run(e: Enemy, name: string, b: number): void {
    const { gs } = this;
    const L = gs.band.leader;
    const B = gs.beat.beatDur;
    const toL = Math.atan2(L.y - e.y, L.x - e.x);
    switch (name) {
      // ---------------- LOAN SHARK
      case 'pitch':
        // the sales pitch: contracts, dealt two beats apart
        if (b % 4 === 0) {
          this.aim = toL;
          gs.tele.add({ kind: 'cone', x: e.x, y: e.y - 20, r: 230, angle: toL, width: 0.62, dur: B, color: RED, owner: e });
        } else if (b % 4 === 1) {
          for (let i = 0; i < 8; i++) gs.shots.fireEnemy('p_card', e.x, e.y - 40, this.aim + (i - 3.5) * 0.15, 170 + (i % 2) * 36, this.dmg(7), { life: 2.6 });
          gs.audio('enemyShot', { volume: 0.4 });
        }
        break;
      case 'dive':
        if (b === 0) {
          this.submerge(e, true);
          gs.fx.floatText(e.x, e.y - 110, 'INTEREST ACCRUING', '#8adcf4', 16, 1.1);
        }
        break;
      case 'stalk':
        if (b % 2 === 1) gs.shots.fireEnemy('p_coin', e.x, e.y - 10, toL, 200, this.dmg(7), { life: 2.2 });
        gs.audio('bassPulse', { volume: 0.35, rate: 0.8 + b * 0.09 });
        break;
      case 'erupt':
        if (b === 0) {
          const x = L.x + L.vx * 0.25;
          const y = L.y + L.vy * 0.25;
          this.strikeAt = { x, y };
          this.slam(x, y, 88, 2, 17, 0x58b8d8, 'boss:shark:erupt');
          gs.audio('rattle', { volume: 0.4, rate: 0.6 });
        } else if (b === 2 && this.strikeAt) {
          e.x = this.strikeAt.x;
          e.y = this.strikeAt.y;
          this.strikeAt = null;
          this.submerge(e, false);
          // compounding: two more coins every time he is paid
          this.ringOf('p_coin', e.x, e.y - 14, Math.min(22, 10 + this.interest * 2), 150, 7, Math.random());
          this.interest++;
          gs.audio('roar', { volume: 0.5, rate: 1.4 });
          gs.fx.shake(0.011, 260);
        }
        break;

      // ---------------- SNAKE EYES
      case 'spit':
        if (b % 4 === 1) {
          gs.tele.add({ kind: 'line', x: e.x, y: e.y, r: 260, angle: toL, width: 26, dur: B, color: RED, owner: e });
          this.aim = toL;
        } else if (b % 4 === 2) {
          // two ones, side by side
          for (const off of [-13, 13]) gs.shots.fireEnemy('p_orb', e.x - Math.sin(this.aim) * off, e.y - 14 + Math.cos(this.aim) * off, this.aim, 285, this.dmg(9), { life: 1.8 });
          gs.audio('enemyShot', { volume: 0.4, rate: 0.7 });
        }
        break;
      case 'strike':
        if (b === 0) {
          this.aim = toL;
          gs.tele.add({ kind: 'line', x: e.x, y: e.y, r: 400, angle: toL, width: 42, dur: B * 1.9, color: RED, owner: e });
          gs.audio('rattle', { volume: 0.5, rate: 1.3 });
        } else if (b === 2) this.dash = { len: 400, angle: this.aim, speed: 660, bounces: 0 };
        break;
      case 'rattle': {
        const tail = this.segs[SEGMENTS - 1];
        if (!tail) break;
        if (b % 4 === 1) {
          gs.tele.add({ kind: 'ring', x: tail.x, y: tail.y, r: 92, inner: 26, dur: B, color: RED });
          gs.audio('rattle', { volume: 0.5, rate: 1.7 });
        } else if (b % 4 === 2) this.ringOf('p_shard', tail.x, tail.y, 13, 140, 7, Math.random());
        break;
      }
      case 'coil':
        if (b === 0) {
          this.coil = { x: L.x, y: L.y };
          gs.fx.floatText(L.x, L.y - 90, 'IT’S CIRCLING', '#ffb07a', 17, 1);
        } else if (b === 4 && this.coil) this.slam(this.coil.x, this.coil.y, 128, 3, 16, 0xff7a2a, 'boss:snake:coil');
        else if (b === 7) this.coil = null;
        break;

      // ---------------- SLIM VOLTAGE
      case 'hip':
        if (b % 2 === 1) {
          for (const off of [-0.09, 0.09]) gs.shots.fireEnemy('p_orb', e.x + 26, e.y - 62, Math.atan2(L.y - e.y + 48, L.x - e.x - 26) + off, 225, this.dmg(7), { life: 2.4 });
          gs.audio('snare', { volume: 0.3, rate: 1.3 });
        }
        if (b === 4) this.strafe *= -1;
        break;
      case 'draw':
        if (b === 0) {
          // aims for two beats, locks for one, fires on the fourth
          this.aimTele = gs.tele.add({ kind: 'line', x: e.x, y: e.y, r: 560, angle: toL, width: 21, dur: B * 3, color: RED, owner: e });
          this.aim = toL;
          gs.audio('tick', { volume: 0.5, rate: 0.8 });
        } else if (b === 1) gs.audio('tick', { volume: 0.5, rate: 1 });
        else if (b === 2) {
          this.aimTele = null;
          gs.fx.floatText(e.x, e.y - 176, 'DRAW!', '#ff9ae8', 28, 0.7);
          gs.audio('tick', { volume: 0.7, rate: 1.8 });
        } else {
          this.bolt(e, this.aim, 560, 25, 18, 'boss:slim:draw', 0x2fe6ff);
          setFrame(e.sprite, 'b_slim_1');
        }
        break;
      case 'lasso':
        if (b === 0) {
          this.aim = toL;
          gs.tele.add({ kind: 'line', x: e.x, y: e.y, r: 380, angle: toL, width: 34, dur: B * 2, color: 0xffcf3a, owner: e });
        } else if (b === 2 && this.bolt(e, this.aim, 380, 38, 6, 'boss:slim:lasso', 0xffcf3a)) {
          const a = Math.atan2(e.y - L.y, e.x - L.x);
          gs.band.shove(Math.cos(a) * 1250, Math.sin(a) * 1250);
          gs.fx.floatText(L.x, L.y - 70, 'REELED IN', '#ffe28a', 20, 0.8);
        }
        break;
      case 'fan':
        if (b === 0) {
          this.aim = toL;
          gs.tele.add({ kind: 'cone', x: e.x, y: e.y - 30, r: 260, angle: toL, width: 0.72, dur: B * 1.5, color: RED, owner: e });
        } else if (b === 2) {
          const side = Math.random() < 0.5 ? -1 : 1;
          for (let i = 0; i < 10; i++) {
            gs.combat.after(i * 0.05, () => {
              if (e.active) gs.shots.fireEnemy('p_orb', e.x + 20, e.y - 60, this.aim + side * (i / 9 - 0.5) * 1.3, 240, this.dmg(7), { life: 2 });
            });
          }
          gs.audio('snare', { volume: 0.5 });
        }
        break;
      case 'blackout':
        if (b === 0) {
          this.dark = true;
          e.invulnerable = true;
          gs.audio('siphonBreak', { volume: 0.4, rate: 0.6 });
          gs.fx.floatText(e.x, e.y - 170, '*click*', '#9fb0c0', 18, 0.7);
        } else if (b === 2) {
          // relights somewhere else, and the floor under him is live first
          const a = Math.atan2(L.vy, L.vx) + (Math.random() - 0.5) * 1.4;
          const p = gs.terrain.nearestWalkable(L.x + Math.cos(a) * 215, L.y + Math.sin(a) * 215, 220) ?? [e.x, e.y];
          e.x = p[0];
          e.y = p[1];
          this.keepHome(e);
          this.slam(e.x, e.y, 74, 1, 13, 0xff3ad0, 'boss:slim:relight');
        } else if (b === 3) {
          this.dark = false;
          e.invulnerable = false;
          gs.fx.ring(e.x, e.y - 60, 0xff3ad0, 10, 130, 0.35, 'fx_ring_thick');
        }
        break;

      // ---------------- THE WHEEL OF MISFORTUNE
      case 'spin':
        if (b === 0) {
          this.spinV = 22;
          const r = Math.random();
          this.wedge = r < 0.44 ? 'red' : r < 0.84 ? 'black' : 'zero';
          gs.fx.floatText(e.x, e.y - 186, 'PLACE YOUR BETS', '#ffe28a', 20, 1.2);
        } else if (b === 3) {
          const text = { red: 'RED — SPOKES', black: 'BLACK — ROLL', zero: 'ZERO — IT RAINS' }[this.wedge];
          gs.fx.floatText(e.x, e.y - 186, text, { red: '#ff6a7a', black: '#d8ccff', zero: '#7dffa0' }[this.wedge], 24, 1.2);
        }
        gs.audio('tick', { volume: 0.5, rate: 1.6 - b * 0.2 });
        break;
      case 'result':
        this.spinResult(e, b, toL, B);
        break;
    }
  }

  private spinResult(e: Enemy, b: number, toL: number, B: number): void {
    const { gs } = this;
    const L = gs.band.leader;
    if (this.wedge === 'red') {
      if (b === 0) {
        this.beams = { a: toL + Math.PI / 4, w: (Math.random() < 0.5 ? -1 : 1) * 0.62, t: 0, warn: B * 2, dur: B * 7 };
        gs.audio('roar', { volume: 0.35, rate: 1.5 });
      } else if (b >= 3 && b % 3 === 0) this.ringOf('p_chip', e.x, e.y - 20, 8, 120, 6, toL + 0.2);
    } else if (this.wedge === 'black') {
      if (b % 4 === 0 && b < 8) {
        this.aim = toL;
        gs.tele.add({ kind: 'line', x: e.x, y: e.y, r: 430, angle: toL, width: 50, dur: B * 1.9, color: RED, owner: e });
        gs.audio('rattle', { volume: 0.4, rate: 0.6 });
      } else if (b % 4 === 2 && b < 8) this.dash = { len: 430, angle: this.aim, speed: 640, bounces: 1 };
    } else if (b % 2 === 0 && b < 8) {
      // it rains: slams on you and around you, and the House drops real money
      this.slam(L.x + L.vx * 0.3, L.y + L.vy * 0.3, 70, 2, 13, 0x7dffa0, 'boss:wheel:rain');
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const x = L.x + Math.cos(a) * 165;
        const y = L.y + Math.sin(a) * 150;
        this.slam(x, y, 62, 2, 13, 0x7dffa0, 'boss:wheel:rain');
        gs.combat.after(B * 2, () => gs.pickups.dropXp(x, y, 3));
      }
    }
  }

  /** Instant shot along a warned line. True when it connects. */
  private bolt(e: Enemy, angle: number, len: number, half: number, dmg: number, src: string, color: number): boolean {
    const { gs } = this;
    const L = gs.band.leader;
    gs.fx.lightning(e.x, e.y - 40, e.x + Math.cos(angle) * len, e.y - 12 + Math.sin(angle) * len, color, 9, 0.2, 7);
    gs.audio('snare', { volume: 0.7, rate: 0.7 });
    gs.fx.shake(0.005, 100);
    const d = Math.hypot(L.x - e.x, L.y - e.y);
    const off = angDiff(Math.atan2(L.y - e.y, L.x - e.x), angle);
    if (d > len + 10 || Math.abs(off) > 1.4 || Math.abs(Math.sin(off)) * d > half + 9) return false;
    return gs.hurtPlayer(this.dmg(dmg), e.x, e.y, src);
  }

  private submerge(e: Enemy, under: boolean): void {
    this.under = under;
    e.frameBase = under ? 'b_loanshark_fin' : 'b_loanshark';
    e.lastFrame = '';
    // only the fin is showing: much less of him to hit
    e.damageTaken = under ? 0.35 : 1;
    e.contact = under ? 8 : MINIBOSSES.loanshark.contactDamage;
    this.gs.fx.ring(e.x, e.y, 0xb08098, 12, 110, 0.35, 'fx_ring_thick');
    for (let i = 0; i < 3; i++) this.gs.fx.death(e.x + (i - 1) * 24, e.y, 0x9a6a7e, false);
  }
}
