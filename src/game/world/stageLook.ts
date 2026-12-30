/**
 * Art choices per stage: which sprites and light colors the shared world
 * builder, objectives and HUD use. Data only (no Phaser), so it is testable.
 */
import type { StageId } from '../../data/stages';

export interface StageLook {
  finaleArt: string;
  finaleScale: number;
  /** Glow on the finale landmark. */
  eye: { dy: number; tint: number; scale: number };
  /** Post repeated around the arena ring, and its glow [ring, gate]. */
  pillar: string;
  barrier: [number, number];
  torch: { key: string; tint: number; dy: number };
  sign: { key: string; color: string; textDy: number; angle: number };
  plaque: string;
  note: string;
  capsule: string;
  capsuleBase: string;
  /** Destructible lock on the capsule. */
  core: string;
  /** Lying flat on the ground (drawn under everything that walks). */
  flat: string[];
  variants: Record<string, number>;
  glowing: Record<string, number>;
  /** Has lettering on it: never mirrored. */
  noFlip: string[];
  /** Weather tint: `haze` is the overlay strength during the surge. */
  storm: { tint: number; flash: number; haze: number; dry: boolean };
}

const ISLAND_LOOK: StageLook = {
  finaleArt: 'lm_spire',
  finaleScale: 1.05,
  eye: { dy: -300, tint: 0xff2a2a, scale: 3 },
  pillar: 'lm_pillar',
  barrier: [0xff2a2a, 0xff5a5a],
  torch: { key: 'd_torch_0', tint: 0xff6a1f, dy: -44 },
  sign: { key: 'lm_sign', color: '#9fe7ff', textDy: -50, angle: -3 },
  plaque: 'lm_plaque',
  note: 'd_bones_1',
  capsule: 'lm_capsule',
  capsuleBase: 'lm_capsule_base',
  core: 'anchor',
  flat: ['fern', 'reed', 'ashrock', 'bones', 'debris', 'luggage', 'cable'],
  variants: {
    palm: 3, fern: 3, spike: 3, reed: 3, ashrock: 3, debris: 3,
    drumtree: 2, pod: 2, horn: 2, crystal: 2, cable: 2, bones: 2, luggage: 2, amp: 2,
    pipe: 1, fork: 1, obelisk: 1, barrel: 1,
  },
  glowing: { crystal: 0xb455ff, obelisk: 0xff2a2a, barrel: 0xff6a1f, fork: 0x2fe6ff, drumtree: 0xff3a1a, pipe: 0x9dff2e },
  noFlip: [],
  storm: { tint: 0x3a1466, flash: 0xb8a0ff, haze: 0.06, dry: false },
};

const VEGAS_LOOK: StageLook = {
  finaleArt: 'lm_casino',
  finaleScale: 1.1,
  eye: { dy: -330, tint: 0xff3ad0, scale: 3.4 },
  pillar: 'lm_bulbpost',
  barrier: [0xff3ad0, 0xffcf3a],
  torch: { key: 'd_lamp_0', tint: 0xff3ad0, dy: -50 },
  sign: { key: 'lm_neonsign', color: '#ffe9a8', textDy: -56, angle: 0 },
  plaque: 'lm_billboard',
  note: 'd_steer_0',
  capsule: 'lm_claw',
  capsuleBase: 'lm_claw_base',
  core: 'anchor_vegas',
  flat: ['scrub', 'redrock', 'steer', 'tires', 'cards'],
  variants: { scrub: 3, redrock: 3, cactus: 3, joshua: 2, steer: 2, tires: 2, hoodoo: 2, neon: 4, marquee: 2, booth: 2, carousel: 2, pole: 1, chips: 2, cards: 2 },
  glowing: { neon: 0x2fe6ff, marquee: 0xffcf3a, booth: 0xff3ad0, carousel: 0xffa0e0, chips: 0xff3a6a },
  noFlip: ['marquee', 'cards'],
  storm: { tint: 0xc07a4a, flash: 0xff9ad8, haze: 0.17, dry: true },
};

const LOOKS: Record<StageId, StageLook> = { island: ISLAND_LOOK, vegas: VEGAS_LOOK };

export function stageLook(id: StageId): StageLook {
  return LOOKS[id];
}

/** Every atlas key a look refers to (used by the art tests). */
export function lookArtKeys(look: StageLook): string[] {
  const decor = Object.entries(look.variants).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => `d_${k}_${i}`));
  return [look.finaleArt, look.pillar, look.torch.key, look.sign.key, look.plaque, look.note, look.capsule, look.capsuleBase, look.core, ...decor];
}
