/**
 * How level 2's creatures fight. Each one asks a different question:
 *   chip      swarm that lunges on the beat (step back on it)
 *   scorpion  instant tail lash down a warned line (sidestep)
 *   tumble    rolls through you and bounces off rock (keep moving)
 *   dice      rolls 1–6 in plain sight, then fires that many (read it)
 *   buzzard   strafing pass that leaves a burning trail (cross behind it)
 *   bandit    spins three reels: what lands is what you get (burst it early)
 *   lizard    makes everyone near it faster and lobs sour notes (kill first)
 */
import type Phaser from 'phaser';
import type { VegasEnemy } from '../../data/enemies';
import { T } from '../art/atlas';
import { INV_RES, setFrame } from '../sceneUtil';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from './Enemy';

const TELE_RED = 0xff3a1a;
const CHARM_RADIUS = 175;

type Move = [number, number];
const STILL: Move = [0, 0];

/** Reel symbols, in atlas order (reel_0 … reel_3). */
const SEVEN = 0;
const CHERRY = 1;
const SKULL = 2;
const BELL = 3;

function angDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class VegasBehaviors {
  private reels = new Map<Enemy, Phaser.GameObjects.Image[]>();
  private tmp: Enemy[] = [];

  constructor(private gs: GameScene) {}

  behave(e: Enemy, kind: VegasEnemy, dt: number, dist: number, ux: number, uy: number): Move {
    switch (kind) {
      case 'chip':
        return this.chip(ux, uy);
      case 'scorpion':
        return this.scorpion(e, dist, ux, uy);
      case 'tumble':
        return this.tumble(e, dt, dist, ux, uy);
      case 'dice':
        return this.dice(e, dt, dist, ux, uy);
      case 'buzzard':
        return this.buzzard(e, dt, dist, ux, uy);
      case 'bandit':
        return this.bandit(e, dist, ux, uy);
      case 'lizard':
        return this.lizard(e, dist, ux, uy);
    }
  }

  onBeat(e: Enemy, beat: number): void {
    if (e.kind !== 'lizard' || beat % 2) return;
    // the serenade: everything in earshot picks up the tempo
    const { gs } = this;
    gs.enemies.queryRadius(e.x, e.y, CHARM_RADIUS, this.tmp);
    let any = false;
    for (const o of this.tmp) {
      if (!o.def || o === e || o.kind === 'lizard') continue;
      o.d.hype = gs.beat.beatDur * 2 + 0.2;
      any = true;
    }
    if (!any) return;
    gs.fx.ring(e.x, e.y, 0x7dff6a, 20, CHARM_RADIUS, 0.4, 'fx_ring', 0.5);
    gs.fx.musicNotes(e.x + e.facing * 14, e.y - 40, 0x7dff6a, 1);
  }

  /** Draw the bandits' reels over their windows. */
  render(): void {
    for (const [e, imgs] of this.reels) {
      const on = e.active && e.kind === 'bandit' && e.sprite.visible;
      for (let i = 0; i < 3; i++) {
        const im = imgs[i];
        im.setVisible(on);
        if (!on) continue;
        const k = e.scaleBase;
        im.setPosition(e.sprite.x + (i - 1) * 14 * k, e.sprite.y - 18.5 * k).setDepth(e.y + 1).setScale(INV_RES * k);
      }
      if (!e.active) this.reels.delete(e);
      if (!e.active) for (const im of imgs) im.destroy();
    }
  }

  // ------------------------------------------------------------------ helpers

  private dmg(e: Enemy): number {
    return (e.def?.projectileDamage ?? 6) * this.gs.enemies.dmgScale() * (e.elite ? 1.25 : 1);
  }

  private ready(e: Enemy): void {
    e.state = 'recover';
    e.stateT = 0;
    e.atkCd = e.def!.attackCooldown * (e.elite ? 0.8 : 1);
    e.tele = null;
  }

  private windup(e: Enemy): void {
    e.state = 'windup';
    e.stateT = 0;
  }

  private approach(e: Enemy, dist: number, ux: number, uy: number): Move {
    const pref = e.def!.preferredRange;
    if (dist > pref + 20) return [ux, uy];
    if (dist < pref - 40) return [-ux * 0.6, -uy * 0.6];
    return STILL;
  }

  // ------------------------------------------------------------------ species

  private chip(ux: number, uy: number): Move {
    // hop on the beat, hang between beats: same average speed, all in one step
    const k = 0.45 + 1.7 * this.gs.beat.pulse(4);
    return [ux * k, uy * k];
  }

  private scorpion(e: Enemy, dist: number, ux: number, uy: number): Move {
    const { gs } = this;
    const L = gs.band.leader;
    const def = e.def!;
    const reach = 215 * (e.elite ? 1.25 : 1);
    if (e.state === 'move') {
      if (e.atkCd <= 0 && dist < reach - 10) {
        this.windup(e);
        e.d.aim = Math.atan2(L.y - e.y, L.x - e.x);
        e.tele = gs.tele.add({ kind: 'line', x: e.x, y: e.y, r: reach, angle: e.d.aim, width: 15, dur: def.telegraph, color: TELE_RED, owner: e });
        gs.audio('rattle', { volume: 0.2, rate: 1.5 });
      }
      return this.approach(e, dist, ux, uy);
    }
    if (e.state === 'windup') {
      if (e.tele) {
        e.tele.x = e.x;
        e.tele.y = e.y;
      }
      if (e.stateT >= def.telegraph) {
        const a = e.d.aim;
        const ex = e.x + Math.cos(a) * reach;
        const ey = e.y + Math.sin(a) * reach;
        gs.fx.lightning(e.x, e.y - 22, ex, ey - 12, 0xffb84a, 4, 0.16, 6);
        gs.fx.sparks(ex, ey - 12, 0xffe28a, 4);
        gs.audio('graze', { volume: 0.35, rate: 0.8 });
        const off = angDiff(Math.atan2(L.y - e.y, L.x - e.x), a);
        if (dist < reach + 10 && Math.abs(off) < 1.4 && Math.abs(Math.sin(off)) * dist < 25) gs.hurtPlayer(this.dmg(e), e.x, e.y, 'scorpion:lash');
        this.ready(e);
      }
      return STILL;
    }
    if (e.stateT > 0.45) e.state = 'move';
    return STILL;
  }

  private tumble(e: Enemy, dt: number, dist: number, ux: number, uy: number): Move {
    const { gs } = this;
    const L = gs.band.leader;
    const def = e.def!;
    if (e.state === 'dive') {
      const speed = 390 * (e.elite ? 1.1 : 1);
      const step = speed * dt;
      const nx = e.x + Math.cos(e.d.aim) * step;
      const ny = e.y + Math.sin(e.d.aim) * step;
      if (gs.terrain.isWalkable(nx, ny)) {
        e.x = nx;
        e.y = ny;
      } else {
        // bounce: reflect on whichever axis is blocked
        const bx = !gs.terrain.isWalkable(nx, e.y);
        const by = !gs.terrain.isWalkable(e.x, ny);
        if (bx || !by) e.d.aim = Math.PI - e.d.aim;
        if (by) e.d.aim = -e.d.aim;
        gs.fx.sparks(e.x, e.y, 0xc9a27a, 4);
      }
      e.sprite.setAngle(e.sprite.angle + (Math.cos(e.d.aim) >= 0 ? 900 : -900) * dt);
      if (!e.d.hit && Math.hypot(L.x - e.x, L.y - e.y) < e.radius + 14) {
        if (gs.hurtPlayer(this.dmg(e), e.x, e.y, 'tumble:roll')) e.d.hit = 1;
      }
      if (e.stateT > 1.05) this.ready(e);
      return STILL;
    }
    // ambles along, turning over as it goes
    e.sprite.setAngle(e.sprite.angle + e.facing * 160 * dt);
    if (e.state === 'windup') {
      if (e.stateT >= def.telegraph) {
        e.state = 'dive';
        e.stateT = 0;
        e.d.hit = 0;
        e.tele = null;
        gs.audio('rattle', { volume: 0.25, rate: 0.7 });
      }
      return STILL;
    }
    if (e.state === 'recover') {
      if (e.stateT > 0.5) e.state = 'move';
      return STILL;
    }
    if (e.atkCd <= 0 && dist < 330) {
      this.windup(e);
      e.d.aim = Math.atan2(L.y - e.y, L.x - e.x);
      e.tele = gs.tele.add({ kind: 'line', x: e.x, y: e.y, r: 390, angle: e.d.aim, width: 19, dur: def.telegraph, color: TELE_RED, owner: e });
    }
    const mv = this.approach(e, dist, ux, uy);
    return [mv[0] - uy * e.d.strafe * 0.5, mv[1] + ux * e.d.strafe * 0.5];
  }

  private dice(e: Enemy, dt: number, dist: number, ux: number, uy: number): Move {
    const { gs } = this;
    const L = gs.band.leader;
    const def = e.def!;
    if (e.state === 'move') {
      if (e.atkCd <= 0 && dist < 300) {
        this.windup(e);
        e.d.face = 0;
        e.d.flip = 0;
        gs.audio('rattle', { volume: 0.25, rate: 1.2 });
      }
      return this.approach(e, dist, ux, uy);
    }
    if (e.state === 'windup') {
      const k = Math.min(1, e.stateT / def.telegraph);
      e.d.hop = Math.sin(Math.min(1, k * 1.6) * Math.PI) * 34;
      e.d.flip -= dt;
      const landed = k >= 0.62;
      if (!landed && e.d.flip <= 0) {
        e.d.flip = 0.07;
        e.d.face = 1 + Math.floor(Math.random() * 6);
        e.sprite.setAngle((Math.random() - 0.5) * 50);
      }
      if (landed && !e.tele) {
        // the number is up: this is what is about to be fired
        e.sprite.setAngle(0);
        e.d.aim = Math.atan2(L.y - e.y, L.x - e.x);
        const n = e.d.face;
        e.tele =
          n === 6
            ? gs.tele.add({ kind: 'ring', x: e.x, y: e.y, r: 110, inner: 30, dur: def.telegraph * 0.38, color: TELE_RED, owner: e })
            : gs.tele.add({ kind: 'cone', x: e.x, y: e.y, r: 170, angle: e.d.aim, width: 0.1 + n * 0.09, dur: def.telegraph * 0.38, color: TELE_RED, owner: e });
        gs.fx.floatText(e.x, e.y - 52, n === 1 ? 'SNAKE EYE' : String(n), n === 6 ? '#ff5a7a' : '#fff0d8', n === 1 ? 14 : 20, 0.55);
      }
      e.frameOverride = `e_dice_face_${Math.max(1, e.d.face)}`;
      if (e.stateT >= def.telegraph) {
        this.rollFire(e, e.d.face);
        e.frameOverride = null;
        e.d.hop = 0;
        this.ready(e);
      }
      return STILL;
    }
    e.frameOverride = null;
    e.d.hop = 0;
    if (e.stateT > 0.6) e.state = 'move';
    return STILL;
  }

  private rollFire(e: Enemy, n: number): void {
    const { gs } = this;
    const dmg = this.dmg(e);
    const y = e.y - 12;
    gs.audio('enemyShot', { volume: 0.28, rate: 0.8 + n * 0.08 });
    if (n === 1) {
      gs.shots.fireEnemy('p_coin', e.x, y, e.d.aim, 340, dmg * 1.5, { life: 1.8, radius: 9 });
      return;
    }
    if (n === 6) {
      const count = e.elite ? 16 : 12;
      for (let i = 0; i < count; i++) gs.shots.fireEnemy('p_chip', e.x, y, (i / count) * Math.PI * 2, 165, dmg, { life: 2.4 });
      gs.fx.ring(e.x, y, 0xff5a7a, 8, 60, 0.25);
      return;
    }
    for (let i = 0; i < n; i++) gs.shots.fireEnemy('p_chip', e.x, y, e.d.aim + (i - (n - 1) / 2) * 0.18, 205, dmg, { life: 2 });
  }

  private buzzard(e: Enemy, dt: number, dist: number, ux: number, uy: number): Move {
    const { gs } = this;
    const L = gs.band.leader;
    const def = e.def!;
    if (e.state === 'move') {
      const pref = def.preferredRange;
      const pull = dist > pref + 30 ? 1 : dist < pref - 30 ? -1 : 0;
      if (e.atkCd <= 0 && dist < 330) {
        this.windup(e);
        const a = Math.atan2(L.y - e.y, L.x - e.x);
        e.d.aim = a;
        e.d.len = dist + 170;
        e.tele = gs.tele.add({ kind: 'line', x: e.x, y: e.y, r: e.d.len, angle: a, width: 22, dur: def.telegraph, color: TELE_RED, owner: e });
        gs.audio('graze', { volume: 0.3, rate: 1.5 });
      }
      return [-uy * e.d.strafe * 0.9 + ux * pull, ux * e.d.strafe * 0.9 + uy * pull];
    }
    if (e.state === 'windup') {
      if (e.stateT >= def.telegraph) {
        e.state = 'dive';
        e.stateT = 0;
        e.d.hit = 0;
        e.d.drop = 0;
        e.tele = null;
        gs.audio('graze', { volume: 0.45, rate: 0.6 });
      }
      return STILL;
    }
    if (e.state === 'dive') {
      const step = 540 * dt;
      e.x += Math.cos(e.d.aim) * step;
      e.y += Math.sin(e.d.aim) * step;
      e.d.len -= step;
      e.d.drop -= step;
      if (e.d.drop <= 0) {
        // broken tubing: embers that stay where they fall
        e.d.drop = 62;
        gs.shots.fireEnemy('p_shard', e.x, e.y - 8, Math.random() * 6.28, 6, this.dmg(e) * 0.55, { life: 1.5 });
      }
      if (!e.d.hit && Math.hypot(L.x - e.x, L.y - e.y) < e.radius + 15) {
        if (gs.hurtPlayer(this.dmg(e), e.x, e.y, 'buzzard:strafe')) e.d.hit = 1;
      }
      if (e.d.len <= 0) {
        this.ready(e);
        e.d.strafe *= -1;
      }
      return STILL;
    }
    if (e.stateT > 0.5) e.state = 'move';
    return STILL;
  }

  private bandit(e: Enemy, dist: number, ux: number, uy: number): Move {
    const { gs } = this;
    const def = e.def!;
    let imgs = this.reels.get(e);
    if (!imgs) {
      imgs = [0, 1, 2].map((i) => gs.add.image(e.x, e.y, ...T(`reel_${(i + 1) % 4}`)));
      this.reels.set(e, imgs);
    }
    if (e.state === 'move') {
      if (e.atkCd <= 0 && dist < 290) {
        this.windup(e);
        // decided up front; the reels only reveal it
        const r = Math.random();
        const win = r < 0.24 ? SEVEN : r < 0.46 ? CHERRY : r < 0.72 ? SKULL : -1;
        e.d.win = win;
        e.d.r0 = win >= 0 ? win : BELL;
        e.d.r1 = win >= 0 ? win : BELL;
        e.d.r2 = win >= 0 ? win : SKULL;
        e.d.shown = 0;
        e.tele = gs.tele.add({ kind: 'circle', x: e.x, y: e.y, r: 120, dur: def.telegraph, color: TELE_RED, owner: e });
        gs.audio('tick', { volume: 0.4, rate: 0.8 });
      }
      return this.approach(e, dist, ux, uy);
    }
    if (e.state === 'windup') {
      if (e.tele) {
        e.tele.x = e.x;
        e.tele.y = e.y;
      }
      const stops = Math.min(3, Math.floor((e.stateT / def.telegraph) * 3.6));
      for (let i = 0; i < 3; i++) setFrame(imgs[i], `reel_${i < stops ? e.d[`r${i}`] : Math.floor(Math.random() * 4)}`);
      if (stops > e.d.shown) {
        e.d.shown = stops;
        gs.audio('tick', { volume: 0.4, rate: 0.9 + stops * 0.25 });
      }
      if (e.stateT >= def.telegraph) {
        this.payOut(e, e.d.win);
        this.ready(e);
      }
      return STILL;
    }
    if (e.stateT > 1) e.state = 'move';
    return STILL;
  }

  private payOut(e: Enemy, win: number): void {
    const { gs } = this;
    const L = gs.band.leader;
    const dmg = this.dmg(e);
    const y = e.y - 26;
    if (win === SEVEN) {
      gs.fx.floatText(e.x, e.y - 96, 'JACKPOT', '#ffe28a', 24, 1);
      gs.audio('brass', { volume: 0.5, rate: 1.4 });
      const n = e.elite ? 18 : 14;
      for (let w = 0; w < 2; w++) {
        gs.combat.after(w * gs.beat.beatDur, () => {
          if (!e.active) return;
          for (let i = 0; i < n; i++) gs.shots.fireEnemy('p_coin', e.x, y, ((i + w * 0.5) / n) * Math.PI * 2, 155, dmg, { life: 3 });
        });
      }
    } else if (win === CHERRY) {
      gs.fx.floatText(e.x, e.y - 96, 'CHERRIES', '#ff7a9a', 20, 1);
      gs.director.waveAround(e.x, e.y, ['chip'], e.elite ? 7 : 5, 60);
      gs.audio('gate', { volume: 0.3, rate: 1.5 });
    } else if (win === SKULL) {
      gs.fx.floatText(e.x, e.y - 96, 'SKULLS', '#efe4cc', 20, 1);
      const a = Math.atan2(L.y - y, L.x - e.x);
      for (let i = 0; i < 5; i++) {
        gs.combat.after(i * 0.1, () => {
          if (e.active) gs.shots.fireEnemy('p_orb', e.x, y, a + (i - 2) * 0.1, 250, dmg, { life: 1.9 });
        });
      }
      gs.audio('enemyShot', { volume: 0.4, rate: 0.6 });
    } else {
      // near miss: the machine jams, and that is your opening
      gs.fx.floatText(e.x, e.y - 96, 'BUST', '#9fe7ff', 24, 1);
      e.stunT = 1.8;
      e.markT = Math.max(e.markT, 1.8);
      gs.audio('siphonBreak', { volume: 0.25, rate: 0.7 });
    }
  }

  private lizard(e: Enemy, dist: number, ux: number, uy: number): Move {
    const { gs } = this;
    const L = gs.band.leader;
    const def = e.def!;
    if (e.state === 'move') {
      if (e.atkCd <= 0 && dist < 380) {
        this.windup(e);
        const lead = def.telegraph * 0.5;
        const x = L.x + L.vx * lead;
        const y = L.y + L.vy * lead;
        const dur = def.telegraph + 0.35;
        gs.tele.add({ kind: 'circle', x, y, r: 58, dur, color: TELE_RED });
        gs.fx.musicNotes(e.x, e.y - 44, 0x7dff6a, 3);
        gs.audio('brass', { volume: 0.16, rate: 1.9 });
        const dmg = this.dmg(e);
        gs.combat.after(dur, () => {
          gs.fx.ring(x, y, 0x7dff6a, 8, 62, 0.28, 'fx_ring_thick');
          gs.fx.musicNotes(x, y - 10, 0x7dff6a, 3);
          gs.audio('enemyShot', { volume: 0.3, rate: 0.5 });
          if (Math.hypot(L.x - x, L.y - y) < 66) gs.hurtPlayer(dmg, x, y, 'lizard:note');
        });
      }
      return this.approach(e, dist, ux, uy);
    }
    if (e.state === 'windup') {
      if (e.stateT >= def.telegraph) this.ready(e);
      return STILL;
    }
    if (e.stateT > 0.4) e.state = 'move';
    return this.approach(e, dist, ux, uy);
  }
}
