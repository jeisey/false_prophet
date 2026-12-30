/**
 * Balance + pacing constants. Everything tunable about a run lives here.
 */

/** Fixed run length: 18:00. The intro does not consume this. */
export const RUN_SECONDS = 18 * 60;

/** Logical design resolution (portrait). Height stretches on tall phones. */
export const LOGICAL_WIDTH = 540;
export const LOGICAL_MIN_HEIGHT = 960;
/** Shortest logical height used on portrait screens (browser chrome eats height). */
export const LOGICAL_PORTRAIT_MIN_HEIGHT = 800;
export const LOGICAL_MAX_HEIGHT = 1200;
/** Max render scale (caps device-pixel-ratio cost on high-DPI phones). */
export const MAX_RENDER_SCALE = 2;
/** Textures are painted at this multiple of their logical size. */
export const ART_RES = 2;

export const PLAYER = {
  baseHp: 150,
  speed: 142,
  /**
   * Velocity response rates (1/s) for frame-rate independent exponential
   * smoothing: v += (target - v) * (1 - e^(-k·dt)).
   * accel 23 -> 90% of the requested velocity in ~100 ms at any refresh rate;
   * brake 34 -> 90% stopped / reversed-through-zero in ~68 ms.
   */
  accel: 23,
  brake: 34,
  invulnAfterHit: 0.65,
  magnetRadius: 120,
  collectRadius: 22,
  radius: 14,
};

/**
 * Floating joystick feel. Distances are CSS pixels of real thumb travel (the
 * HUD converts pointer coordinates through the live layout transform), so the
 * stick feels the same on every screen density and render scale.
 *
 * The radius decides how far the thumb wanders. Because the origin trails the
 * thumb, every turn or reversal costs travel proportional to the radius, and
 * that travel adds up to a slow walk toward the screen edge. At 30 px a
 * reversal took 54 px of glide; at 16 px it takes ~29 px, small enough to
 * steer by rolling the thumb. Going much lower backfires: a thumb that relaxes
 * 4-6 px while holding a direction would stall the character.
 */
export const JOYSTICK = {
  /** No output inside this radius (absorbs a resting thumb's jitter). */
  deadZone: 5,
  /** Thumb travel for full speed at sensitivity 1. */
  radius: 16,
  /**
   * Ease-out exponent: magnitude = 1 - (1 - t)^curve. 2 reaches 90% speed at
   * ~13 px of travel (sensitivity 1) and stays near full when a held thumb
   * relaxes a little.
   */
  curve: 2,
  /** The origin trails the thumb at radius × this, so reversing is short. */
  followRatio: 1,
  /**
   * Player-facing sensitivity (settings): divides the travel radius.
   * 0.5 = 32 px (long, fine control), 1.3 = ~12 px (the shortest usable throw).
   */
  sensitivityMin: 0.5,
  sensitivityMax: 1.3,
  sensitivityDefault: 1,
  /** On-screen ring radius never shrinks below this (CSS px) so it stays readable. */
  minVisualRadius: 44,
  /**
   * Full deflection draws the knob this far out (fraction of the ring radius),
   * overlapping the rim. The ring is bigger than the real throw, so without
   * this full speed would look half-pushed and invite the thumb to keep going.
   */
  knobReach: 0.68,
};

/**
 * SIGNATURE: the once-per-run low-health challenge for the starting member.
 * Separate from SOLO (cooldown button) and BREAKDOWN (full-band meter).
 */
export const SIGNATURE = {
  /** Triggers on a non-lethal hit that takes HP from >= this fraction to strictly below it. */
  hpThreshold: 0.5,
  /** Foreground UI-clock budget (seconds). intro + input + resolve must stay <= 7. */
  introSeconds: 0.35,
  maxInputSeconds: 6,
  resolveSeconds: 0.6,
  /** Quicker fade when the player skips. */
  skipResolveSeconds: 0.25,
  /** Largest UI-clock step accepted in one frame (guards against a missed lifecycle event). */
  maxClockStep: 0.25,
  /** Brief invulnerability when control returns, on EVERY outcome (success, fail, timeout, skip). */
  reentryGrace: 0.9,
  /** Action buttons ignore input for this long after the overlay closes. */
  inputLock: 0.2,
  /** Music level while the challenge is up (music keeps playing in sync, muffled). */
  musicDuck: 0.45,
  rewards: {
    /** VEX — BLACKOUT CADENZA: rapid chain-strike + haste. */
    lead: { range: 430, maxTargets: 10, damage: 85, hopSeconds: 0.055, bossMul: 0.6, hasteMul: 1.35, hasteSeconds: 4 },
    /** ASH — RIFFBREAKER: three forward shockwaves. */
    rhythm: { waves: 3, waveGap: 0.17, range: 250, halfAngle: 0.95, damage: 60, knock: 640, clearRadius: 250, bossMul: 0.6 },
    /** GRAVE — DEADWEIGHT: one low-end pulse + one capped heal. */
    bass: { radius: 235, damage: 130, knock: 220, healFrac: 0.18, bossMul: 0.6 },
    /** RIOT — EIGHT COUNT RIOT: travelling shockwave + stagger. */
    drums: { startRadius: 40, endRadius: 370, travelSeconds: 0.6, damage: 70, stun: 1.3, knock: 180, bossMul: 0.5 },
    /** NYX — FINAL CHORUS: heal + brief damage reduction. */
    vocals: { healFrac: 0.25, damageTakenMul: 0.6, wardSeconds: 5 },
  },
};

export const COMPANION = {
  followSpeedMul: 1.3,
  slotRadius: 58,
  engageRadius: 200,
  leashRadius: 170,
  teleportDistance: 620,
  /** Companion attack damage relative to the leader's kit. */
  damageMul: 0.72,
  /** Companion signature fires every N bars. */
  specialEveryBars: 12,
};

export const SOLO = {
  cooldown: 13,
  /** Charge gained per kill (seconds shaved off the cooldown). */
  killRefund: 0.05,
};

export const BREAKDOWN = {
  perKill: 0.009,
  perEliteHit: 0.004,
  perGraze: 0.02,
  perSecondInCombat: 0.006,
  ampCharge: 0.25,
  /** Meter granted instantly when the full band assembles. */
  startingMeter: 0.5,
  /** Length of the heightened "breakdown" state (bars). */
  durationBars: 2,
  damage: 260,
};

/** Cumulative XP required to reach level index+2 (level 1 -> 2 needs [0]). */
export const XP_THRESHOLDS = [
  18, 50, 100, 170, 270, 400, 570, 790, 1080, 1460, 1960, 2600, 3400, 4400, 5600, 7000, 8600, 10400, 12400, 14600,
];

/** Fraction of max HP restored on each level-up / on each rescue. */
export const LEVEL_UP_HEAL = 0.15;
export const RESCUE_HEAL = 0.5;
/** Passive regen (HP/s): the band keeps each other going. Base + per companion. */
export const REGEN = { base: 0.3, perCompanion: 0.25 };

export const PICKUPS = {
  healAmount: 0.22,
  healDropChance: 0.012,
  ampDropChance: 0.008,
  gearDropChance: 0.006,
  gearDuration: 14,
  eliteHealChance: 0.35,
};

export const PACING = {
  /** Remaining seconds at which the island intensity rises. */
  surgeAtRemaining: 9.5 * 60,
  /** Distance at which a rescue site wakes up. */
  siteEngageRadius: 430,
  /** "Defend until release": seconds the band must hold the capsule, by rescue index. */
  releaseSeconds: [18, 24, 30, 36],
  /** How close the band must stay for the release to progress. */
  releaseRadius: 190,
  /** Arena radius for the final encounter. */
  arenaRadius: 430,
  portalOffset: 560,
};

export const ENEMY_SCALING = {
  /** HP multiplier gained per elapsed minute. Mild on purpose: density scales harder. */
  hpPerMinute: 0.05,
  surgeHpBonus: 0.15,
  /** Damage multiplier gained per elapsed minute. */
  damagePerMinute: 0.025,
};

export const SPAWN = {
  /** Enemies per second at start / at 18 min. */
  rateStart: 1.2,
  rateEnd: 4.2,
  surgeRateBonus: 0.9,
  /** Extra spawn rate per recruited companion (the band gets louder -> the island answers). */
  ratePerCompanion: 0.25,
  capStart: 55,
  capEnd: 135,
  /** Distance outside the view where regular enemies appear. */
  ringPadding: 70,
  despawnDistance: 1300,
  eliteChanceStart: 0.0,
  eliteChanceEnd: 0.06,
  /** A bar-synced swarm pulse every N bars. */
  swarmEveryBars: 16,
};
