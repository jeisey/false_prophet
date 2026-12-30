/**
 * THE PIT BOSS — dealer, bouncer and owner of the Last Chance.
 *
 * Phase 1: deals card fans, throws chips, and calls the wheel: the arena
 *          floor becomes a roulette table and one color burns. Read the call,
 *          stand on the other one.
 * Phase 2: THE HOUSE EDGE — holds two bandmates as collateral (their stems
 *          drop out) behind three coin boxes. Break a box to win one back.
 * Phase 3: ALL IN — everything at once, faster, with the BREAKDOWN primed.
 */
import Phaser from 'phaser';
import { App } from '../../app';
import { BAND, type MemberId } from '../../data/band';
import { PIT_BOSS } from '../../data/enemies';
import { VEGAS_BOSS_LINES as LINES } from '../../data/lore';
import { VEGAS_MAP } from '../../data/vegas';
import { T } from '../art/atlas';
import type { Brain, Enemy } from '../enemies/Enemy';
import { INV_RES } from '../sceneUtil';
import type { GameScene } from '../scenes/GameScene';
import { DEPTH } from '../systems/Fx';
import { sectorColor, type Color } from '../systems/vegasMath';
import type { FinalBoss } from './registry';

const RED = 0xff2a4a;
const GOLD = 0xffcf3a;
const PINK = 0xff3ad0;
const VOICE = '#ff7ae0';
const TABLE = VEGAS_MAP.finale;
/** The table felt: sectors run from the casino steps out to the lights. */
const FELT = { inner: 60, outer: TABLE.barrierRadius - 26, dy: 0 };

interface Wheel {
  offset: number;
  sectors: number;
  burn: Color;
  t: number;
  dur: number;
  fired: boolean;
}

export class PitBossBrain implements Brain, FinalBoss {
  phase: 1 | 2 | 3 = 1;
  boss!: Enemy;
  anchors: { e: Enemy; member: MemberId | null }[] = [];
  suppressed: MemberId[] = [];
  private t = 0;
  private beats = 0;
  private stunT = 0;
  private transitioning = 0;
  private dying = false;
  private wheel: Wheel | null = null;
  private aim = 0;
  private dealSide = 1;
  private throwT = [0, 0];
  private head!: Phaser.GameObjects.Image;
  private halo!: Phaser.GameObjects.Image;
  private hands: Phaser.GameObjects.Image[] = [];
  private felt!: Phaser.GameObjects.Graphics;
  private cables!: Phaser.GameObjects.Graphics;

  constructor(
    private gs: GameScene,
    private onDefeated: () => void,
  ) {}

  spawn(): Enemy | null {
    const { gs } = this;
    const e = gs.enemies.spawnCustom('pit_body', TABLE.x, TABLE.y + 60, PIT_BOSS.hp, PIT_BOSS.radius, this, { kind: 'boss', originY: 0.8, contact: 13, mass: 1 });
    if (!e) return null;
    this.boss = e;
    e.label = PIT_BOSS.name;
    e.gore = PINK;
    e.flying = true;
    this.halo = gs.add.image(e.x, e.y, ...T('pit_halo')).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2 * INV_RES);
    this.head = gs.add.image(e.x, e.y, ...T('pit_head')).setOrigin(0.5, 0.88).setScale(1.1 * INV_RES);
    this.hands = [-1, 1].map((s) => gs.add.image(e.x, e.y, ...T('pit_hand')).setScale(INV_RES).setFlipX(s < 0));
    this.felt = gs.add.graphics().setDepth(DEPTH.telegraph - 2);
    this.cables = gs.add.graphics().setDepth(DEPTH.telegraph + 10);
    e.sprite.setScale(INV_RES * 0.2).setAlpha(0);
    gs.tweens.add({ targets: e.sprite, alpha: 1, duration: 900 });
    gs.hud()?.bossCard(PIT_BOSS.name, PIT_BOSS.title);
    gs.hud()?.say(PIT_BOSS.name, LINES.intro, VOICE);
    gs.audio('roar', { volume: 0.9, rate: 0.8 });
    gs.audio('brass', { volume: 0.5, rate: 0.6 });
    gs.fx.shake(0.012, 700);
    return e;
  }

  get hpFrac(): number {
    return this.boss ? this.boss.hp / this.boss.maxHp : 0;
  }

  private get shielded(): boolean {
    return this.anchors.some((a) => a.e.active);
  }

  // ------------------------------------------------------------------ frame

  update(e: Enemy, dt: number): void {
    const { gs } = this;
    this.t += dt;
    this.stunT -= dt;
    this.transitioning -= dt;
    // works the table: slides side to side, dips on the bar
    const tx = TABLE.x + Math.sin(this.t * 0.42) * 170;
    const ty = TABLE.y + 60 + Math.sin(this.t * 0.9) * 18;
    e.x += (tx - e.x) * Math.min(1, dt * 1.5);
    e.y += (ty - e.y) * Math.min(1, dt * 1.5);
    this.pose(e, dt);
    this.drawCables(e);
    this.updateWheel(dt);
    if (this.dying) return;

    if (this.phase === 1 && this.hpFrac <= 0.66) this.enterPhase2();
    else if (this.phase === 2 && this.hpFrac <= 0.33 && !this.shielded) this.enterPhase3();
    if (this.phase === 2 && this.anchors.length && !this.shielded && e.damageTaken < 1) {
      // every marker paid: the House is out of credit
      e.damageTaken = 1.15;
      this.stunT = 3;
      const lead = BAND[gs.band.leader.id];
      gs.hud()?.say(lead.name, 'He’s out of chips — hit him!', lead.colorCss);
      gs.fx.ring(e.x, e.y - 130, 0xffffff, 20, 240, 0.5, 'fx_ring_thick');
      gs.audio('siphonBreak', { volume: 0.8 });
    }
  }

  private pose(e: Enemy, dt: number): void {
    const { gs } = this;
    const intro = Math.min(1, this.t / 1.2);
    const pulse = gs.beat.pulse(4);
    const beat = gs.beat.beat;
    e.sprite.setScale(INV_RES * (0.2 + 0.8 * intro) * (1 + 0.015 * pulse));
    const neck = e.y - 170 * intro;
    const slump = this.stunT > 0 ? 16 : 0;
    this.halo.setPosition(e.x, neck - 30).setRotation(this.t * (this.phase === 3 ? 0.9 : 0.25)).setDepth(e.y - 2).setAlpha((0.55 + 0.4 * gs.beat.barPulse()) * intro).setScale(INV_RES * 1.2 * (1 + 0.05 * pulse));
    this.head
      .setPosition(e.x, neck + 14 + slump - pulse * 3)
      .setRotation(Math.sin(beat * Math.PI * 0.5) * 0.06 + (this.stunT > 0 ? 0.25 : 0))
      .setDepth(e.y + 1)
      .setAlpha(intro);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      this.throwT[i] = Math.max(0, this.throwT[i] - dt * 3.4);
      const k = this.throwT[i];
      const bob = Math.sin(beat * Math.PI + i * Math.PI) * 9;
      this.hands[i]
        .setPosition(e.x + s * (122 + k * 26), e.y - 66 + bob + k * 44 + slump * 2)
        .setRotation(s * (0.5 - k * 1.1))
        .setDepth(e.y + 3)
        .setAlpha(intro);
    }
    const flash = e.flashT > 0;
    for (const p of [this.head, ...this.hands]) {
      if (flash) p.setTintFill(0xffffff);
      else p.clearTint();
    }
  }

  private drawCables(e: Enemy): void {
    const g = this.cables;
    g.clear();
    const pulse = this.gs.beat.pulse(4);
    for (const a of this.anchors) {
      if (!a.e.active) continue;
      const m = a.member ? this.gs.band.get(a.member) : null;
      const x = m ? m.x : e.x;
      const y = m ? m.y - 30 : e.y - 110;
      g.lineStyle(6, PINK, 0.25 + 0.4 * pulse).lineBetween(a.e.x, a.e.y - 60, x, y);
      g.lineStyle(2, 0xffe0f6, 0.8).lineBetween(a.e.x, a.e.y - 60, x, y);
    }
  }

  // ------------------------------------------------------------------ the wheel

  private callWheel(beats: number): void {
    const { gs } = this;
    if (this.wheel) return;
    const burn: Color = Math.random() < 0.5 ? 'red' : 'black';
    this.wheel = { offset: Math.random() * Math.PI * 2, sectors: this.phase === 3 ? 10 : 8, burn, t: 0, dur: gs.beat.beatDur * beats, fired: false };
    const safe = burn === 'red' ? 'BLACK' : 'RED';
    gs.hud()?.toast(`${burn.toUpperCase()} BURNS — STAND ON ${safe}`, burn === 'red' ? '#ff8a9a' : '#d8ccff', gs.beat.beatDur * beats);
    gs.audio('gate', { volume: 0.5, rate: 0.8 });
  }

  private updateWheel(dt: number): void {
    const g = this.felt;
    g.clear();
    const w = this.wheel;
    if (!w) return;
    const { gs } = this;
    w.t += dt;
    const k = Math.min(1, w.t / w.dur);
    const step = (Math.PI * 2) / w.sectors;
    const cx = TABLE.x;
    const cy = TABLE.y + FELT.dy;
    const after = w.t - w.dur;
    for (let i = 0; i < w.sectors; i++) {
      const color: Color = i % 2 === 0 ? 'red' : 'black';
      const a0 = w.offset + i * step;
      const a1 = a0 + step;
      const burns = color === w.burn;
      if (after < 0) {
        this.wedge(cx, cy, FELT.outer, a0, a1, color === 'red' ? 0xc2183f : 0x0a0610, burns ? 0.34 : 0.22);
        if (burns) {
          // danger reads without color: hatching plus a fill that grows to the rim
          this.wedge(cx, cy, FELT.inner + (FELT.outer - FELT.inner) * k, a0, a1, 0xff4a2a, 0.16 + 0.2 * k);
          g.lineStyle(3, 0xff8a5a, 0.35 + 0.4 * gs.beat.pulse(4));
          for (let r = FELT.inner + 30; r < FELT.outer; r += 46) {
            g.beginPath();
            g.arc(cx, cy, r, a0 + 0.05, a1 - 0.05);
            g.strokePath();
          }
        }
        g.lineStyle(burns ? 2 : 5, burns ? 0xffcf3a : 0xc8ffd8, burns ? 0.4 : 0.55 + 0.35 * gs.beat.pulse(4));
        for (const a of [a0 + 0.02, a1 - 0.02]) g.lineBetween(cx + Math.cos(a) * FELT.inner, cy + Math.sin(a) * FELT.inner, cx + Math.cos(a) * FELT.outer, cy + Math.sin(a) * FELT.outer);
      } else if (burns) this.wedge(cx, cy, FELT.outer, a0, a1, 0xffb04a, 0.75 * (1 - after / 0.45));
    }
    if (!w.fired && after >= 0) {
      w.fired = true;
      gs.audio('boom', { volume: 0.6, rate: 1.2 });
      gs.fx.shake(0.012, 260);
      gs.fx.flash(0xff6a3a, 0.16, 160);
      for (let i = w.burn === 'red' ? 0 : 1; i < w.sectors; i += 2) {
        const a = w.offset + (i + 0.5) * step;
        for (const r of [170, 330, 470]) gs.fx.sparks(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0xffa03a, 6);
      }
      const L = gs.band.leader;
      const dx = L.x - cx;
      const dy = L.y - cy;
      if (Math.hypot(dx, dy) < FELT.outer + 10 && sectorColor(dx, dy, w.offset, w.sectors) === w.burn) gs.hurtPlayer(this.dmg(17), L.x, L.y + 1, 'pit:wheel');
    }
    if (after > 0.45) this.wheel = null;
  }

  private wedge(cx: number, cy: number, r: number, a0: number, a1: number, color: number, alpha: number): void {
    const g = this.felt;
    g.fillStyle(color, Math.max(0, alpha));
    g.slice(cx, cy, r, a0, a1, false);
    g.fillPath();
  }

  // ------------------------------------------------------------------ phases

  private enterPhase2(): void {
    const { gs } = this;
    const e = this.boss;
    this.phase = 2;
    this.transitioning = 2;
    this.wheel = null;
    e.damageTaken = 0.15;
    gs.hud()?.say(PIT_BOSS.name, LINES.phase2, VOICE);
    gs.hud()?.phaseBanner('PHASE 2 — THE HOUSE EDGE');
    gs.audio('roar', { volume: 0.8, rate: 0.6 });
    gs.fx.flash(0x000000, 0.4, 400);
    gs.shots.clearAllEnemyShots();
    // two companions become collateral: their parts drop out of the song
    const comps = gs.band.members.filter((m) => !m.isLeader).map((m) => m.id);
    Phaser.Utils.Array.Shuffle(comps);
    this.suppressed = comps.slice(0, 2);
    for (const id of this.suppressed) {
      gs.band.freeze(id, true);
      App.audio.suppressStem(id);
      gs.hud()?.setSuppressed(id, true);
    }
    const spots: [number, MemberId | null][] = [
      [Math.PI * 0.18, this.suppressed[0] ?? null],
      [Math.PI * 0.82, this.suppressed[1] ?? null],
      [-Math.PI * 0.5, null],
    ];
    for (const [a, member] of spots) {
      const x = TABLE.x + Math.cos(a) * 350;
      const y = TABLE.y + 40 + Math.sin(a) * 330;
      const box = gs.enemies.spawnCustom('anchor_vegas', x, y, Math.round(520 * (1 + gs.run.elapsed / 60 / 50)), 24, {
        update: (en) => {
          en.sprite.setScale(INV_RES * 1.4 * (1 + 0.05 * gs.beat.pulse()));
        },
        onDeath: (en) => this.boxBroken(en, member),
      }, { kind: 'structure', originY: 0.95, scale: 1.4 });
      if (!box) {
        if (member) this.release(member);
        continue;
      }
      box.label = member ? `COLLATERAL: ${BAND[member].name}` : 'COIN BOX: SHIELD';
      gs.fx.ring(x, y, PINK, 10, 80, 0.4, 'fx_ring_thick');
      this.anchors.push({ e: box, member });
    }
    gs.objectives.setBossHint('BREAK THE COIN BOXES');
  }

  private release(member: MemberId): void {
    const { gs } = this;
    gs.band.freeze(member, false);
    const at = App.audio.restoreStem(member);
    gs.hud()?.setSuppressed(member, false);
    gs.stemPulseAt(member, at);
    const m = gs.band.get(member);
    if (m) gs.fx.floatText(m.x, m.y - 70, `${BAND[member].name} IS BACK`, BAND[member].colorCss, 22, 1.6);
  }

  private boxBroken(en: Enemy, member: MemberId | null): void {
    const { gs } = this;
    gs.fx.death(en.x, en.y - 40, GOLD, true);
    gs.fx.ring(en.x, en.y - 40, 0xffffff, 10, 140, 0.4, 'fx_ring_thick');
    gs.audio('siphonBreak', { volume: 0.8 });
    gs.fx.shake(0.01, 250);
    for (let i = 0; i < 5; i++) gs.pickups.dropXp(en.x + (i - 2) * 16, en.y + 12, 6);
    if (member) this.release(member);
    if (this.anchors.every((a) => !a.e.active || a.e === en)) gs.objectives.setBossHint(gs.stage.text.destroyBoss);
  }

  private enterPhase3(): void {
    const { gs } = this;
    this.phase = 3;
    this.transitioning = 1.5;
    this.boss.damageTaken = 1.1;
    gs.hud()?.say(PIT_BOSS.name, LINES.phase3, VOICE);
    gs.hud()?.phaseBanner('PHASE 3 — ALL IN');
    if (gs.run.breakdownUnlocked) gs.run.addBreakdown(1);
    gs.objectives.setBossHint('UNLEASH THE BREAKDOWN');
    gs.fx.ring(this.boss.x, this.boss.y - 130, PINK, 10, 300, 0.6, 'fx_ring_thick');
    gs.audio('roar', { volume: 0.9, rate: 1.1 });
  }

  // ------------------------------------------------------------------ beats

  onBeat(e: Enemy): void {
    if (this.dying || this.t < 1.5 || this.transitioning > 0 || this.stunT > 0) return;
    const b = this.beats++;
    const inBar = b % 4;
    const bar = Math.floor(b / 4);
    if (this.phase === 3) this.allIn(e, bar, inBar);
    else if (this.phase === 2 && this.shielded) this.houseEdge(e, bar, inBar);
    else this.openTable(e, bar, inBar);
  }

  private dmg(base: number): number {
    return base * this.gs.enemies.dmgScale();
  }

  private handPos(side: number): [number, number] {
    const h = this.hands[side > 0 ? 1 : 0];
    return [h.x, h.y + 10];
  }

  private openTable(e: Enemy, bar: number, inBar: number): void {
    const { gs } = this;
    const mode = bar % 5;
    if (mode === 0 || mode === 3) this.dealFan(inBar, 9);
    else if (mode === 1) {
      if (inBar === 0) this.callWheel(4);
    } else if (mode === 2) {
      // the shuffle: two streams crossing from both hands
      for (const side of [-1, 1]) {
        const [x, y] = this.handPos(side);
        for (let k = 0; k < 4; k++) gs.shots.fireEnemy('p_card', x, y, Math.PI / 2 + side * (1.35 - inBar * 0.42) + k * 0.13 * -side, 140 + k * 14, this.dmg(7), { life: 4.4 });
        this.throwT[side > 0 ? 1 : 0] = 1;
      }
      gs.audio('enemyShot', { volume: 0.32, rate: 1.3 });
    } else if (inBar === 0) {
      gs.director.waveAround(e.x + (bar % 2 ? 210 : -210), e.y + 40, ['dice', 'chip', 'chip', 'scorpion'], this.phase === 1 ? 5 : 4, 70);
      gs.audio('rattle', { volume: 0.4 });
    } else if (inBar === 2) this.chipSlam(0.25);
  }

  private houseEdge(e: Enemy, bar: number, inBar: number): void {
    if (bar % 3 === 1) {
      if (inBar === 0) this.callWheel(4);
      return;
    }
    if (bar % 3 === 2) {
      // the dealer's line: a row of cards sweeps down the table, two seats empty
      if (inBar === 0) this.cardWall(e);
      return;
    }
    if (inBar % 2 === 0) this.chipSlam(0.25);
  }

  private allIn(e: Enemy, bar: number, inBar: number): void {
    const { gs } = this;
    const L = gs.band.leader;
    if (bar % 4 === 1 && inBar === 0) this.callWheel(4);
    if (bar % 4 === 3) {
      if (inBar === 0) this.cardWall(e);
      return;
    }
    if (inBar % 2 === 0) this.dealFan(inBar, 7);
    else if (bar % 4 !== 1) {
      const n = 18;
      const gap = Math.atan2(L.y - e.y, L.x - e.x) + (Math.random() - 0.5) * 1.6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const da = Phaser.Math.Angle.Wrap(a - gap);
        if (Math.abs(da) < 0.5) continue; // the way through
        gs.shots.fireEnemy('p_chip', e.x, e.y - 60, a, 145, this.dmg(7), { life: 4 });
      }
      gs.audio('enemyShot', { volume: 0.35 });
    } else this.chipSlam(0.2);
    if (inBar === 0 && bar % 4 === 2) gs.director.waveAround(e.x, e.y + 160, ['chip', 'dice', 'buzzard'], 5, 200);
  }

  /** Warned on one beat, dealt on the next, from alternating hands. */
  private dealFan(inBar: number, cards: number): void {
    const { gs } = this;
    const L = gs.band.leader;
    if (this.phase === 3 || inBar % 2 === 0) {
      const [x, y] = this.handPos(this.dealSide);
      this.aim = Math.atan2(L.y - y, L.x - x);
      gs.tele.add({ kind: 'cone', x, y, r: 250, angle: this.aim, width: 0.62, dur: gs.beat.beatDur, color: RED });
      const side = this.dealSide;
      const aim = this.aim;
      gs.combat.after(gs.beat.beatDur * 0.98, () => {
        if (this.dying || this.stunT > 0) return;
        for (let i = 0; i < cards; i++) gs.shots.fireEnemy('p_card', x, y, aim + (i - (cards - 1) / 2) * 0.15, 165 + (i % 2) * 22, this.dmg(7), { life: 4 });
        this.throwT[side > 0 ? 1 : 0] = 1;
        gs.audio('enemyShot', { volume: 0.4, rate: 0.8 });
      });
      this.dealSide *= -1;
    }
  }

  private chipSlam(lead: number): void {
    const { gs } = this;
    const L = gs.band.leader;
    const x = L.x + L.vx * lead;
    const y = L.y + L.vy * lead;
    const dur = gs.beat.beatDur * 2;
    gs.tele.add({ kind: 'circle', x, y, r: 70, dur, color: RED });
    gs.combat.after(dur, () => {
      if (this.dying) return;
      gs.fx.ring(x, y, GOLD, 10, 78, 0.25, 'fx_ring_thick');
      gs.audio('kick', { volume: 0.45, rate: 0.75 });
      const P = gs.band.leader;
      if (Math.hypot(P.x - x, P.y - y) < 78) gs.hurtPlayer(this.dmg(12), x, y, 'pit:slam');
      for (let i = 0; i < 6; i++) gs.shots.fireEnemy('p_chip', x, y, (i / 6) * Math.PI * 2 + 0.3, 110, this.dmg(6), { life: 1.1 });
    });
  }

  private cardWall(e: Enemy): void {
    const { gs } = this;
    const L = gs.band.leader;
    const n = 15;
    const gap = Phaser.Math.Clamp(Math.round((L.x - TABLE.x) / 66) + (Math.random() < 0.5 ? -2 : 2), -5, 5);
    const y = e.y - 40;
    gs.hud()?.toast('FIND THE EMPTY SEAT', '#ffe28a', 1.5);
    const gx = TABLE.x + (gap + 0.5) * 66;
    gs.tele.add({ kind: 'line', x: gx, y, r: 420, angle: Math.PI / 2, width: 50, dur: gs.beat.beatDur * 2, color: 0x7dffa0 });
    gs.combat.after(gs.beat.beatDur * 2, () => {
      if (this.dying) return;
      for (let i = 0; i < n; i++) {
        const seat = i - (n - 1) / 2;
        if (seat === gap || seat === gap + 1) continue;
        gs.shots.fireEnemy('p_card', TABLE.x + seat * 66, y, Math.PI / 2, 175, this.dmg(9), { life: 4.2, radius: 9, weak: false });
      }
      this.throwT = [1, 1];
      gs.audio('crash', { volume: 0.4, rate: 1.3 });
    });
  }

  // ------------------------------------------------------------------ the end

  onDeath(e: Enemy): void {
    this.dying = true;
    const { gs } = this;
    for (const id of this.suppressed) {
      if (!App.audio.suppressedStems.has(id)) continue;
      App.audio.restoreStem(id);
      gs.band.freeze(id, false);
      gs.hud()?.setSuppressed(id, false);
    }
    for (const a of this.anchors) if (a.e.active) gs.enemies.remove(a.e);
    this.wheel = null;
    this.felt.clear();
    this.cables.clear();
    const { x, y } = e;
    gs.hud()?.say(PIT_BOSS.name, LINES.defeat, VOICE);
    gs.slowMo(0.3, 1.4);
    gs.shots.clearAllEnemyShots();
    for (let i = 0; i < 4; i++) {
      gs.combat.after(0.15 + i * 0.47, () => {
        const px = x + (Math.random() - 0.5) * 160;
        const py = y - 40 - Math.random() * 150;
        gs.fx.ring(px, py, i % 2 ? GOLD : PINK, 20, 200 + i * 60, 0.6, 'fx_ring_thick');
        gs.fx.death(px, py, i % 2 ? GOLD : PINK, true);
        gs.audio('boom', { volume: 0.8 });
        gs.fx.shake(0.014, 300);
      });
    }
    const parts = [this.halo, this.head, ...this.hands];
    gs.combat.after(2.1, () => {
      gs.fx.flash(0xffffff, 0.9, 700);
      gs.audio('crash', { volume: 0.8 });
      for (const p of parts) p.destroy();
      this.cables.destroy();
      this.felt.destroy();
      this.onDefeated();
    });
    gs.tweens.add({ targets: parts, alpha: 0, scale: INV_RES * 1.6, duration: 2000 });
  }
}
