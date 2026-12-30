/**
 * Credits shown under SETTINGS. The studio tracks are played on recordings
 * other people made and shared; the CC BY 4.0 ones require this line wherever
 * the music goes. Full details and links: CREDITS.md.
 */
export interface MusicCredit {
  what: string;
  who: string;
}

export const MUSIC_CREDITS: readonly MusicCredit[] = [
  { what: 'NULL HYMN, BURY ME IN NEON', who: 'Original songs written for this game. Recordings below were edited, re-pitched, amped and mixed.' },
  { what: 'Guitars', who: 'Guitar-TECHS by H. E. Pedroza Villalobos, T. Taheri, W. Abreu, R. Corey, I. R. Roman. CC BY 4.0.' },
  { what: 'Drums', who: 'CrocellKit by DrumGizmo.org, sampled by Lars Muldjord with Crocell and JBOSound. CC BY 4.0.' },
  { what: 'Screams', who: 'Extreme Metal Vocals Dataset by M. Tailleur, J. Pinquier, L. Millot, C. Vogel, M. Lagrange, A. Marmoret, B. Pasdeloup. CC BY 4.0.' },
  { what: 'Singing', who: 'Synthesized with SoulX-Singer (Apache 2.0) from altered VocalSet voices by J. Wilkins, P. Seetharaman, A. Wahl, B. Pardo. CC BY 4.0.' },
  { what: 'Bass', who: 'Growlybass by Karoryfer Samples. CC0.' },
  { what: 'Amps and cabinet', who: 'Neural Amp Modeler captures by Helga B, Tim R, Jason Z; Dauntless impulse responses by resington.' },
];
