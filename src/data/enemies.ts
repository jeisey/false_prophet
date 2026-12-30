/**
 * The Tessitura's fauna: alien organisms that absorb whatever culture they
 * land in and grow it as organs. The island grew instruments; the desert
 * outside Vegas grew a casino. Stats here are base values at minute 0; see ENEMY_SCALING.
 */

export type IslandEnemy = 'tick' | 'maraca' | 'castanet' | 'tambourine' | 'mantis' | 'tuba' | 'metronome';
export type VegasEnemy = 'chip' | 'scorpion' | 'dice' | 'buzzard' | 'bandit' | 'tumble' | 'lizard';
export type EnemyKind = IslandEnemy | VegasEnemy;

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  radius: number;
  contactDamage: number;
  xp: number;
  flying?: boolean;
  /** Knockback resistance 0..1. */
  mass: number;
  /** Visual scale of the sprite relative to its painted size. */
  scale: number;
  /** Preferred distance from the band (0 = melee rush). */
  preferredRange: number;
  /** Seconds between attack attempts. */
  attackCooldown: number;
  /** Seconds of telegraph before an attack lands. */
  telegraph: number;
  projectileDamage: number;
  /** Death burst color. */
  gore: number;
  firstSightLine?: string;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  tick: {
    kind: 'tick', name: 'DRUMLET TICK', hp: 7, speed: 104, radius: 9, contactDamage: 3, xp: 1,
    mass: 0.1, scale: 1, preferredRange: 0, attackCooldown: 0, telegraph: 0, projectileDamage: 0, gore: 0xd9c9a3,
  },
  maraca: {
    kind: 'maraca', name: 'MARACA MAW', hp: 20, speed: 80, radius: 14, contactDamage: 6, xp: 1,
    mass: 0.25, scale: 1, preferredRange: 150, attackCooldown: 3.8, telegraph: 0.6, projectileDamage: 6, gore: 0xff4a2a,
    firstSightLine: 'Of course it’s maracas.',
  },
  castanet: {
    kind: 'castanet', name: 'CASTANET CRAB', hp: 28, speed: 74, radius: 15, contactDamage: 6, xp: 2,
    mass: 0.35, scale: 1, preferredRange: 210, attackCooldown: 3.1, telegraph: 0.5, projectileDamage: 6, gore: 0xc0281f,
  },
  tambourine: {
    kind: 'tambourine', name: 'TAMBOURINE REAPER', hp: 44, speed: 62, radius: 18, contactDamage: 7, xp: 2,
    mass: 0.4, scale: 1, preferredRange: 120, attackCooldown: 4.2, telegraph: 0.7, projectileDamage: 8, gore: 0xe8d9b0,
  },
  mantis: {
    kind: 'mantis', name: 'CYMBAL MANTIS', hp: 38, speed: 112, radius: 17, contactDamage: 8, xp: 3, flying: true,
    mass: 0.3, scale: 1, preferredRange: 190, attackCooldown: 5, telegraph: 1.0, projectileDamage: 12, gore: 0xd4a52a,
    firstSightLine: 'Those are cymbals. On a bug.',
  },
  tuba: {
    kind: 'tuba', name: 'TUBA GULPER', hp: 170, speed: 42, radius: 30, contactDamage: 9, xp: 6,
    mass: 0.85, scale: 1, preferredRange: 150, attackCooldown: 5.5, telegraph: 1.1, projectileDamage: 10, gore: 0xc99a2e,
    firstSightLine: 'Is that thing... inhaling?',
  },
  metronome: {
    kind: 'metronome', name: 'METRONOME SENTINEL', hp: 95, speed: 30, radius: 22, contactDamage: 7, xp: 5,
    mass: 0.9, scale: 1, preferredRange: 240, attackCooldown: 0, telegraph: 0.47, projectileDamage: 7, gore: 0x8a7cff,
  },

  // ---------------------------------------------------------------- level 2
  chip: {
    kind: 'chip', name: 'LUCKY CHIP', hp: 8, speed: 112, radius: 10, contactDamage: 3, xp: 1,
    mass: 0.1, scale: 1, preferredRange: 0, attackCooldown: 0, telegraph: 0, projectileDamage: 0, gore: 0xff3a6a,
  },
  scorpion: {
    kind: 'scorpion', name: 'TWANGTAIL', hp: 23, speed: 80, radius: 14, contactDamage: 6, xp: 1,
    mass: 0.25, scale: 1, preferredRange: 165, attackCooldown: 3.7, telegraph: 0.65, projectileDamage: 7, gore: 0xffa03a,
    firstSightLine: 'Its tail is a guitar string. Rude.',
  },
  tumble: {
    kind: 'tumble', name: 'TUMBLEWIRE', hp: 34, speed: 78, radius: 17, contactDamage: 7, xp: 2,
    mass: 0.3, scale: 1, preferredRange: 230, attackCooldown: 4.4, telegraph: 0.75, projectileDamage: 9, gore: 0xc9a27a,
  },
  dice: {
    kind: 'dice', name: 'BONE ROLLER', hp: 44, speed: 60, radius: 18, contactDamage: 7, xp: 2,
    mass: 0.45, scale: 1, preferredRange: 190, attackCooldown: 4.2, telegraph: 0.8, projectileDamage: 7, gore: 0xf4ead2,
    firstSightLine: 'Dice. Actual, angry dice.',
  },
  buzzard: {
    kind: 'buzzard', name: 'NEON BUZZARD', hp: 34, speed: 116, radius: 16, contactDamage: 7, xp: 3, flying: true,
    mass: 0.3, scale: 1, preferredRange: 200, attackCooldown: 4.8, telegraph: 0.9, projectileDamage: 11, gore: 0x2fe6ff,
  },
  bandit: {
    kind: 'bandit', name: 'ONE-ARMED BANDIT', hp: 180, speed: 40, radius: 29, contactDamage: 9, xp: 6,
    mass: 0.85, scale: 1, preferredRange: 170, attackCooldown: 5.4, telegraph: 1.2, projectileDamage: 9, gore: 0xffcf3a,
    firstSightLine: 'Do NOT let it land on sevens.',
  },
  lizard: {
    kind: 'lizard', name: 'LOUNGE LIZARD', hp: 84, speed: 56, radius: 20, contactDamage: 6, xp: 5,
    mass: 0.55, scale: 1, preferredRange: 270, attackCooldown: 3.6, telegraph: 0.6, projectileDamage: 8, gore: 0x7dff6a,
    firstSightLine: 'He’s covering us. Badly. Kill him first.',
  },
};

export type IslandMiniboss = 'maracon' | 'belcher' | 'percussionist' | 'warden';
export type VegasMiniboss = 'loanshark' | 'snakeeyes' | 'slim' | 'wheel';
export type MinibossKind = IslandMiniboss | VegasMiniboss;

export interface MinibossDef {
  kind: MinibossKind;
  name: string;
  title: string;
  hp: number;
  radius: number;
  speed: number;
  contactDamage: number;
  color: number;
}

export const MINIBOSSES: Record<MinibossKind, MinibossDef> = {
  maracon: { kind: 'maracon', name: 'THE GRAND MARACON', title: 'Rattle-King of Rattlewood', hp: 1700, radius: 46, speed: 62, contactDamage: 16, color: 0xff4a2a },
  belcher: { kind: 'belcher', name: 'THE BRASS BELCHER', title: 'Foghorn of the Brassmire', hp: 2200, radius: 52, speed: 40, contactDamage: 18, color: 0xd9a72b },
  percussionist: { kind: 'percussionist', name: 'THE PERCUSSIONIST', title: 'Many Hands, One Groove', hp: 2200, radius: 46, speed: 70, contactDamage: 16, color: 0x2fe6ff },
  warden: { kind: 'warden', name: 'THE TEMPO WARDEN', title: 'Keeper of the Harvest Clock', hp: 2400, radius: 50, speed: 34, contactDamage: 18, color: 0x8a7cff },
  loanshark: { kind: 'loanshark', name: 'THE LOAN SHARK', title: 'Interest Compounds. So Does He.', hp: 1950, radius: 46, speed: 74, contactDamage: 17, color: 0x58b8d8 },
  snakeeyes: { kind: 'snakeeyes', name: 'SNAKE EYES', title: 'The Longest Losing Streak', hp: 2100, radius: 38, speed: 88, contactDamage: 15, color: 0xff7a2a },
  slim: { kind: 'slim', name: 'SLIM VOLTAGE', title: 'Fastest Dead Hand in the Boneyard', hp: 1850, radius: 42, speed: 64, contactDamage: 14, color: 0xff3ad0 },
  wheel: { kind: 'wheel', name: 'THE WHEEL OF MISFORTUNE', title: 'Round and Round and Out', hp: 2250, radius: 54, speed: 46, contactDamage: 18, color: 0xffcf3a },
};

export interface FinalBossDef {
  name: string;
  title: string;
  hp: number;
  radius: number;
}

export const FINAL_BOSS: FinalBossDef = {
  name: 'THE NULL MAESTRO',
  title: 'Conductor of a Silent Universe',
  hp: 62000,
  radius: 70,
};

export const PIT_BOSS: FinalBossDef = {
  name: 'THE PIT BOSS',
  title: 'The House, in Person',
  hp: 64000,
  radius: 68,
};
