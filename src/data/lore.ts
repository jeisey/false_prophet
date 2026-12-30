/**
 * THE TESSITURA — the alien civilization behind the Resonance Snare.
 *
 * Their creed: every living thing is a note, and a note's worth is its
 * RESONANCE. Exceptional musicians radiate harvestable energy. The Tessitura
 * rank all life on a single scale — from NEGLIGIBLE to SOVEREIGN — and quietly
 * collect the loudest voices in the universe to complete "the First Chord".
 *
 * FALSE PROPHET registered as a five-part SOVEREIGN signature. The storm that
 * took their plane down was a Resonance Snare; the island is a living
 * harvesting station whose fauna absorb musical ideas and grow them as organs.
 *
 * Station 21 sits under the desert outside Las Vegas and has been running a
 * casino since 1961: people bet the one thing the Tessitura want, and the House
 * collects. When the band's tour bus drove over it, the House recognised the
 * signature that wrecked station 7 — and opened the road.
 *
 * Lore is delivered in tiny doses: transmissions, signs, rescue lines, and the
 * boss. Never as a stop-the-action dump.
 */

export const ALIEN_RACE = 'THE TESSITURA';

export interface Transmission {
  from: string;
  text: string;
}

export const TRANSMISSIONS = {
  start: {
    from: 'TESSITURA HARVEST NET',
    text: 'Five-part signature grounded. Rank: SOVEREIGN. Separate. Measure. Siphon.',
  },
  firstRescue: {
    from: 'TESSITURA HARVEST NET',
    text: 'Specimen two has escaped its siphon. Irregular. Increase the choir.',
  },
  surge: {
    from: 'TESSITURA HARVEST NET',
    text: 'They are getting LOUDER. Accelerate extraction. Release the brass.',
  },
  fullBand: {
    from: 'TESSITURA HARVEST NET',
    text: '...the chord is whole. Maestro, conduct them into silence.',
  },
  bossDefeat: {
    from: 'TESSITURA HARVEST NET',
    text: 'Harvest station 7 lost. Re-rank species: “HUMAN” — DANGEROUS.',
  },
} satisfies Record<string, Transmission>;

export const VEGAS_TRANSMISSIONS = {
  start: {
    from: 'STATION 21 — THE HOUSE',
    text: 'Welcome back, SOVEREIGN. You owe us one harvest station. Deal them out. Separately.',
  },
  firstRescue: {
    from: 'STATION 21 — THE HOUSE',
    text: 'A prize has left its machine. Loosen nothing. Send the floor staff.',
  },
  surge: {
    from: 'STATION 21 — THE HOUSE',
    text: 'They are on a streak. Bring up the weather. Nobody counts cards in a sandstorm.',
  },
  fullBand: {
    from: 'STATION 21 — THE HOUSE',
    text: '...five of a kind. That is not a legal hand. Pit Boss to the floor.',
  },
  bossDefeat: {
    from: 'STATION 21 — THE HOUSE',
    text: 'The House... has lost. Amend the odds. Amend ALL the odds.',
  },
} satisfies Record<string, Transmission>;

export interface BossLines {
  intro: string;
  phase2: string;
  phase3: string;
  defeat: string;
}

export const VEGAS_BOSS_LINES: BossLines = {
  intro: 'Table minimum is one soul. I see five. Shall we play?',
  phase2: 'I’ll be holding on to your chips. All of them.',
  phase3: 'Fine. ALL IN. The House does not blink.',
  defeat: 'Nobody... beats... the... House...',
};

export const BOSS_LINES: BossLines = {
  intro: 'Be honored, little prophets. Only the loud are worth keeping.',
  phase2: 'Rests are also music. Let me show you silence.',
  phase3: 'Impossible. Your chord... resolves?',
  defeat: 'An... unresolved... cadence...',
};

export const MINIBOSS_LINES: Record<string, string> = {
  maracon: '*furious rattling*',
  belcher: '*a note so low it has weather*',
  percussionist: '*counts you in with forty hands*',
  warden: 'TICK. TOCK. YOUR TEMPO IS INSUFFICIENT.',
  loanshark: '*a fin. in sand. circling.*',
  snakeeyes: '*rattles in 7/8*',
  slim: 'This stage ain’t big enough, sugar.',
  wheel: 'ROUND AND ROUND SHE GOES!',
};

export interface IntroPanel {
  caption: string;
  sfx: string | null;
}

export const INTRO_PANELS: readonly IntroPanel[] = [
  { caption: 'FALSE PROPHET. Somewhere over the ocean. One more gig.', sfx: null },
  { caption: 'A storm builds out of nowhere. Faster than weather should.', sfx: 'thunder' },
  { caption: 'It isn’t lightning. It’s a WAVEFORM — and it’s listening.', sfx: 'transmission' },
  { caption: 'The instruments scream back. Every gauge dies at once.', sfx: 'roar' },
  { caption: 'CRASH.', sfx: 'boom' },
  { caption: '', sfx: null },
];

export const VEGAS_INTRO_PANELS: readonly IntroPanel[] = [
  { caption: 'Route 666, Nevada. The Golden Coffin, tonight. Doors in half an hour.', sfx: 'rattle' },
  { caption: 'A hearse with a trailer and a bar. Best bus they ever had.', sfx: 'bassPulse' },
  { caption: 'Then the road opens its eye.', sfx: 'portal' },
  { caption: 'NOT AGAIN—', sfx: 'roar' },
  { caption: 'JACKPOT.', sfx: 'boom' },
  { caption: '', sfx: null },
];

export const TUTORIAL_HINTS = {
  move: 'DRAG ANYWHERE TO MOVE',
  moveDesktop: 'WASD / ARROWS TO MOVE',
  solo: 'SOLO IS READY — TAP IT',
  soloDesktop: 'SOLO READY — PRESS SPACE',
};
