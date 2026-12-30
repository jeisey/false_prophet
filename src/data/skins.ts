/**
 * Cosmetic character skins.
 *
 * A skin changes how a band member LOOKS (costume, instrument, effect accent)
 * and nothing else: no stats, no hitboxes, no timings. Skin ids are their own
 * namespace — they are never member ids / stem ids, and choosing a skin never
 * mutates the BAND definitions.
 *
 * `resolveAppearance()` is the single place that turns (member, skin) into art
 * keys and effect colors. Everything that draws a band member goes through it.
 *
 * Pure data + functions (no Phaser, no DOM) so it is unit-testable.
 */
import { BAND, MEMBER_ORDER, type MemberId } from './band';

/**
 * 'winterstorm' is a set: the same id exists for all five members (ids are
 * looked up per member, and art keys carry the member id, so they never clash).
 */
export type SkinId = 'original' | 'ultragoth' | 'hairmetal' | 'gravedigger' | 'junkyard' | 'blackmass' | 'winterstorm';

export const ORIGINAL_SKIN: SkinId = 'original';

/** Sprite animation frames every appearance must provide. */
export const LOOK_FRAMES = ['idle0', 'idle1', 'run0', 'run1', 'run2', 'run3', 'atk'] as const;
export type LookFrame = (typeof LOOK_FRAMES)[number];

export interface SkinDef {
  id: SkinId;
  member: MemberId;
  /** Full display name, e.g. "ULTRAGOTH VEX". */
  name: string;
  /** Short label for compact buttons, e.g. "ULTRAGOTH". */
  short: string;
  /** One line shown under the skin picker. */
  blurb: string;
  /**
   * Cosmetic effect accents: `primary` tints the member's attacks / SOLO /
   * SIGNATURE visuals, `secondary` is the highlight (cores, sparks, edges).
   * These are NOT the gameplay identity color (BAND[id].color), which keeps
   * marking HUD slots, objective signals and damage numbers.
   */
  fx: { primary: number; secondary: number };
}

const original = (member: MemberId): SkinDef => ({
  id: 'original',
  member,
  name: `ORIGINAL ${BAND[member].name}`,
  short: 'ORIGINAL',
  blurb: 'Straight off the tour bus.',
  fx: { primary: BAND[member].color, secondary: 0xffffff },
});

/** The WINTERSTORM set's shared highlight: every member's hits get the same frozen core. */
const FROST = 0xbfeeff;

/** Every member: Original first, then the themed skins. */
export const SKINS: Record<MemberId, readonly SkinDef[]> = {
  lead: [
    original('lead'),
    {
      id: 'ultragoth',
      member: 'lead',
      name: 'ULTRAGOTH VEX',
      short: 'ULTRAGOTH',
      blurb: 'Cathedral shoulders, torn velvet, a stained-glass axe.',
      fx: { primary: 0x9a5cff, secondary: 0xd9d2ff },
    },
    {
      id: 'winterstorm',
      member: 'lead',
      name: 'WINTERSTORM VEX',
      short: 'WINTERSTORM',
      blurb: 'Jack Frost with a grudge. Icicle hair, a V carved from aurora ice.',
      fx: { primary: 0x8f86ff, secondary: FROST },
    },
  ],
  rhythm: [
    original('rhythm'),
    {
      id: 'hairmetal',
      member: 'rhythm',
      name: 'HAIRMETAL ASH',
      short: 'HAIRMETAL',
      blurb: 'Teased to the rafters. Leopard print. Zebra-stripe guitar.',
      fx: { primary: 0xff7a1f, secondary: 0xff4fb0 },
    },
    {
      id: 'winterstorm',
      member: 'rhythm',
      name: 'WINTERSTORM ASH',
      short: 'WINTERSTORM',
      blurb: 'Heavy-metal Santa. Frozen beard, candy-cane axe, naughty list only.',
      fx: { primary: 0xff8a2b, secondary: FROST },
    },
  ],
  bass: [
    original('bass'),
    {
      id: 'gravedigger',
      member: 'bass',
      name: 'GRAVEDIGGER GRAVE',
      short: 'GRAVEDIGGER',
      blurb: 'Undertaker’s hat, grave dirt, and a shovel with four strings.',
      fx: { primary: 0x8dff3a, secondary: 0xa8ffd8 },
    },
    {
      id: 'winterstorm',
      member: 'bass',
      name: 'WINTERSTORM GRAVE',
      short: 'WINTERSTORM',
      blurb: 'Krampus on low end. Horns, sleigh bells, and a whole fir tree with four strings.',
      fx: { primary: 0x4dff6e, secondary: FROST },
    },
  ],
  drums: [
    original('drums'),
    {
      id: 'junkyard',
      member: 'drums',
      name: 'JUNKYARD RIOT',
      short: 'JUNKYARD',
      blurb: 'Scrap armor, hazard stripes, oil-drum snare, wrench sticks.',
      fx: { primary: 0x2fe6ff, secondary: 0xffb02a },
    },
    {
      id: 'winterstorm',
      member: 'drums',
      name: 'WINTERSTORM RIOT',
      short: 'WINTERSTORM',
      blurb: 'A nutcracker, wound too tight. Tall shako, icicle epaulettes, candy-cane sticks.',
      fx: { primary: 0x3fc4ff, secondary: FROST },
    },
  ],
  vocals: [
    original('vocals'),
    {
      id: 'blackmass',
      member: 'vocals',
      name: 'BLACK MASS NYX',
      short: 'BLACK MASS',
      blurb: 'Ceremonial black, an iron halo, a censer for a microphone.',
      fx: { primary: 0xff5ccf, secondary: 0xf2e6ff },
    },
    {
      id: 'winterstorm',
      member: 'vocals',
      name: 'WINTERSTORM NYX',
      short: 'WINTERSTORM',
      blurb: 'The Snow Queen. A crown of ice, a gown that freezes at the hem.',
      fx: { primary: 0xff6db0, secondary: FROST },
    },
  ],
};

export type Loadout = Record<MemberId, SkinId>;

export const DEFAULT_LOADOUT: Readonly<Loadout> = Object.freeze({
  lead: 'original',
  rhythm: 'original',
  bass: 'original',
  drums: 'original',
  vocals: 'original',
});

export function skinsFor(member: MemberId): readonly SkinDef[] {
  return SKINS[member];
}

export function isValidSkin(member: MemberId, skin: unknown): skin is SkinId {
  return typeof skin === 'string' && SKINS[member].some((s) => s.id === skin);
}

export function skinDef(member: MemberId, skin: SkinId): SkinDef {
  return SKINS[member].find((s) => s.id === skin) ?? SKINS[member][0];
}

/** Validate an untrusted (saved) loadout: unknown / foreign ids fall back to Original. */
export function sanitizeLoadout(raw: unknown): Loadout {
  const out: Loadout = { ...DEFAULT_LOADOUT };
  if (raw && typeof raw === 'object') {
    for (const m of MEMBER_ORDER) {
      const v = (raw as Record<string, unknown>)[m];
      if (isValidSkin(m, v)) out[m] = v;
    }
  }
  return out;
}

/**
 * Art-key stem for an appearance. Original keeps the historic keys
 * (`m_lead_idle0`, `portrait_lead`…); themed skins insert the skin id
 * (`m_lead_ultragoth_idle0`, `portrait_lead_ultragoth`…).
 */
export function artStem(member: MemberId, skin: SkinId): string {
  return skin === 'original' || !isValidSkin(member, skin) ? member : `${member}_${skin}`;
}

const css = (n: number) => '#' + n.toString(16).padStart(6, '0');

export interface Appearance {
  member: MemberId;
  skin: SkinId;
  /** Full skin display name. */
  name: string;
  /** Atlas key of an animation frame. */
  sprite(frame: LookFrame): string;
  /** Atlas key prefix for animation frames: `${spritePrefix}${frame}`. */
  spritePrefix: string;
  captive: string;
  portrait: string;
  solo: string;
  /** Cosmetic effect accent (attacks, SOLO, SIGNATURE, member-owned particles). */
  fx: number;
  fxCss: string;
  /** Cosmetic highlight accent. */
  fx2: number;
  fx2Css: string;
}

const cache = new Map<string, Appearance>();

/** The single appearance resolver. Results are cached (one entry per member + skin). */
export function resolveAppearance(member: MemberId, skin: SkinId = 'original'): Appearance {
  const id: SkinId = isValidSkin(member, skin) ? skin : 'original';
  const k = `${member}/${id}`;
  let a = cache.get(k);
  if (!a) {
    const def = skinDef(member, id);
    const stem = artStem(member, id);
    const spritePrefix = `m_${stem}_`;
    a = {
      member,
      skin: id,
      name: def.name,
      sprite: (frame) => spritePrefix + frame,
      spritePrefix,
      captive: `m_${stem}_captive`,
      portrait: `portrait_${stem}`,
      solo: `solo_${stem}`,
      fx: def.fx.primary,
      fxCss: css(def.fx.primary),
      fx2: def.fx.secondary,
      fx2Css: css(def.fx.secondary),
    };
    cache.set(k, a);
  }
  return a;
}

/** Every (member, skin) pair that must have art. */
export function allAppearances(): Appearance[] {
  return MEMBER_ORDER.flatMap((m) => SKINS[m].map((s) => resolveAppearance(m, s.id)));
}
