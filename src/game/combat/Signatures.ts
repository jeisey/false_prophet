/**
 * SIGNATURE rewards — what a cleared low-health challenge actually does.
 *
 * One reward per starter, fired at most once per run by GameScene on the first
 * running step after the overlay closes. Each is deliberately different from
 * that member's SOLO (no second SHREDSTORM beam, barrier, gravity well, blast
 * beats or marked cone) and bounded: capped targets, one capped heal, reduced
 * effect on bosses, no kill guarantees, no invulnerability.
 *
 * All numbers live in SIGNATURE.rewards (gameConfig.ts). Everything runs
 * through the normal Combat pipeline and game-time `combat.after`, so it
 * freezes with the game like any other attack.
 */
import { SIGNATURE } from '../../config/gameConfig';
import { SIGNATURES } from '../../data/signatures';
import { DEPTH } from '../systems/Fx';
import type { Enemy } from '../enemies/Enemy';
import type { Musician } from '../entities/Band';
import type { GameScene } from '../scenes/GameScene';

export class Signatures {
  /** How many rewards have fired this run (debug / tests: must never exceed 1). */
  fired = 0;
  private tmp: Enemy[] = [];

  constructor(private gs: GameScene) {}

  /** Fire the reward for `m` (the run's starter / leader). */
  execute(m: Musician): void {
    const gs = this.gs;
    this.fired++;
    const def = SIGNATURES[m.id];
    gs.fx.floatText(m.x, m.y - 78, def.shout, m.look.fx2Css, 28, 1.3);
    gs.fx.flash(m.color, 0.2, 180);
    gs.fx.ring(m.x, m.y - 20, m.color2, 14, 150, 0.45, 'fx_ring_thick');
    gs.audio('solo', { volume: 0.45, rate: 1.15 });
    gs.haptic('heavy');
    m.atkT = 0.4;
    switch (m.id) {
      case 'lead':
        this.blackoutCadenza(m);
        break;
      case 'rhythm':
        this.riffbreaker(m);
        break;
      case 'bass':
        this.deadweight(m);
        break;
      case 'drums':
        this.eightCountRiot(m);
        break;
      case 'vocals':
        this.finalChorus(m);
        break;
    }
  }

  private scale(): number {
    return this.gs.run.mods.damageMul;
  }

  /** VEX: a rapid chain-strike through a capped set of nearby enemies, then haste. */
  private blackoutCadenza(m: Musician): void {
    const gs = this.gs;
    const R = SIGNATURE.rewards.lead;
    const hit = new Set<number>();
    let from = { x: m.x, y: m.y - 30 };
    const strike = (i: number): void => {
      const n = gs.enemies.nearest(m.x, m.y, R.range, (e) => !hit.has(e.id) && e.targetable);
      if (!n) return;
      hit.add(n.id);
      const ty = n.y - n.radius * 0.5;
      gs.fx.lightning(from.x, from.y, n.x, ty, m.color, 3.4, 0.2, 16);
      gs.fx.sparks(n.x, ty, m.color2, 5);
      gs.combat.damageEnemy(n, R.damage * this.scale(), m.id, { bossMul: R.bossMul, noOctave: true });
      gs.audio('zap', { volume: 0.2, rate: 1 + i * 0.07 });
      from = { x: n.x, y: ty };
    };
    for (let i = 0; i < R.maxTargets; i++) gs.combat.after(i * R.hopSeconds, () => strike(i));
    gs.band.hasteMul = R.hasteMul;
    gs.band.hasteT = R.hasteSeconds;
  }

  /** ASH: three forward shockwaves that erase hostile shots and hurl enemies back. */
  private riffbreaker(m: Musician): void {
    const gs = this.gs;
    const R = SIGNATURE.rewards.rhythm;
    const wave = (i: number): void => {
      const ang = m.facing;
      const ox = m.x;
      const oy = m.y - 12;
      gs.combat.coneDamage(ox, oy, ang, R.halfAngle, R.range, R.damage * this.scale(), m.id, { knock: R.knock, bossMul: R.bossMul, noOctave: true });
      gs.shots.clearEnemyShots(ox, oy, R.clearRadius, false);
      for (let k = 1; k <= 3; k++) {
        const d = R.range * (0.2 + k * 0.26);
        gs.fx.ring(ox + Math.cos(ang) * d, oy + Math.sin(ang) * d, k === 2 ? m.color2 : m.color, 10 + k * 8, 34 + k * 26, 0.24 + k * 0.04, 'fx_square', 0.9);
      }
      gs.fx.burst(gs.fx.spark, ox + Math.cos(ang) * R.range * 0.5, oy + Math.sin(ang) * R.range * 0.5, m.color2, 8);
      gs.fx.shake(0.007, 120);
      gs.audio('chord', { volume: 0.4, rate: 0.82 + i * 0.1 });
      gs.audio('boom', { volume: 0.3, rate: 1.2 });
    };
    for (let i = 0; i < R.waves; i++) gs.combat.after(i * R.waveGap, () => wave(i));
  }

  /** GRAVE: one low-end damage pulse plus ONE capped heal (never per enemy). */
  private deadweight(m: Musician): void {
    const gs = this.gs;
    const R = SIGNATURE.rewards.bass;
    gs.combat.areaDamage(m.x, m.y - 10, R.radius, R.damage * this.scale(), m.id, { knock: R.knock, bossMul: R.bossMul, noOctave: true });
    const healed = gs.run.heal(gs.run.maxHp * R.healFrac);
    gs.fx.ring(m.x, m.y - 10, m.color, 16, R.radius, 0.5, 'fx_ring_thick', 1, DEPTH.telegraph + 4);
    gs.fx.ring(m.x, m.y - 10, m.color2, 10, R.radius * 0.7, 0.36, 'fx_ring');
    gs.fx.burst(gs.fx.shard, m.x, m.y - 10, m.color, 18);
    gs.fx.shake(0.012, 240);
    gs.audio('boom', { volume: 0.65 });
    gs.audio('heal', { volume: 0.55 });
    if (healed > 0) gs.fx.floatText(m.x, m.y - 48, `+${Math.round(healed)}`, '#7dffb0', 20, 1.1, m);
  }

  /** RIOT: a travelling percussion shockwave that damages and staggers the crowd. */
  private eightCountRiot(m: Musician): void {
    const gs = this.gs;
    const R = SIGNATURE.rewards.drums;
    const cx = m.x;
    const cy = m.y - 8;
    const hit = new Set<number>();
    const steps = 8;
    gs.fx.ring(cx, cy, m.color, R.startRadius, R.endRadius, R.travelSeconds, 'fx_ring_thick', 1, DEPTH.telegraph + 4);
    gs.fx.ring(cx, cy, m.color2, R.startRadius * 0.6, R.endRadius * 0.92, R.travelSeconds * 1.08, 'fx_ring', 0.7);
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      // match the ring's cubic ease-out so damage lands where the wave is drawn
      const r = R.startRadius + (R.endRadius - R.startRadius) * (1 - Math.pow(1 - k, 3));
      gs.combat.after(k * R.travelSeconds, () => {
        gs.enemies.queryRadius(cx, cy, r, this.tmp);
        for (const e of this.tmp.slice()) {
          if (hit.has(e.id) || !e.targetable) continue;
          hit.add(e.id);
          const dx = e.x - cx;
          const dy = e.y - cy;
          const d = Math.hypot(dx, dy) || 1;
          gs.combat.damageEnemy(e, R.damage * this.scale(), m.id, { kx: dx / d, ky: dy / d, knock: R.knock, bossMul: R.bossMul, noOctave: true });
          // bosses and structures shrug off the stagger
          if (e.active && e.kind !== 'boss' && e.kind !== 'structure') e.stunT = Math.max(e.stunT, R.stun);
        }
        if (i % 2 === 1) gs.audio('kick', { volume: 0.35, rate: 0.9 + k * 0.3 });
        else gs.fx.sparks(cx + (Math.random() - 0.5) * r, cy + (Math.random() - 0.5) * r, m.color2, 3);
      });
    }
    gs.fx.shake(0.01, 300);
    gs.audio('snare', { volume: 0.5 });
  }

  /** NYX: a restorative chorus — one heal plus brief damage reduction. */
  private finalChorus(m: Musician): void {
    const gs = this.gs;
    const R = SIGNATURE.rewards.vocals;
    const healed = gs.run.heal(gs.run.maxHp * R.healFrac);
    gs.band.wardMul = R.damageTakenMul;
    gs.band.wardT = R.wardSeconds;
    for (let k = 0; k < 3; k++) {
      gs.combat.after(k * 0.14, () => gs.fx.ring(m.x, m.y - 24, k === 1 ? m.color2 : m.color, 20, 120 + k * 46, 0.7, 'fx_ring', 0.85, DEPTH.fx, m));
    }
    gs.fx.musicNotes(m.x, m.y - 40, m.color2, 8);
    gs.audio('heal', { volume: 0.75 });
    gs.audio('scream', { volume: 0.3, rate: 0.6 });
    if (healed > 0) gs.fx.floatText(m.x, m.y - 48, `+${Math.round(healed)}`, '#7dffb0', 20, 1.1, m);
  }
}
