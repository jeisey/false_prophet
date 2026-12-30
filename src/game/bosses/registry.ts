/** Which brain drives which boss, per stage. */
import type { MinibossKind, VegasMiniboss } from '../../data/enemies';
import type { MemberId } from '../../data/band';
import type { Enemy } from '../enemies/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { MinibossBrain } from './Minibosses';
import { NullMaestroBrain } from './NullMaestro';
import { PitBossBrain } from './PitBoss';
import { VegasMinibossBrain } from './VegasMinibosses';

/** What the objective system needs from a final boss. */
export interface FinalBoss {
  boss: Enemy;
  /** Structures holding captured bandmates (phase 2). */
  anchors: { e: Enemy; member: MemberId | null }[];
  spawn(): Enemy | null;
}

export function createFinalBoss(gs: GameScene, onDefeated: () => void): FinalBoss {
  return gs.stage.id === 'vegas' ? new PitBossBrain(gs, onDefeated) : new NullMaestroBrain(gs, onDefeated);
}

const VEGAS_KINDS: readonly MinibossKind[] = ['loanshark', 'snakeeyes', 'slim', 'wheel'];

function isVegas(kind: MinibossKind): kind is VegasMiniboss {
  return VEGAS_KINDS.includes(kind);
}

/** Spawn a rescue-site guardian; `rescued` scales its health. */
export function spawnMiniboss(gs: GameScene, kind: MinibossKind, x: number, y: number, rescued: number, onDefeat: () => void): Enemy | null {
  if (isVegas(kind)) return VegasMinibossBrain.spawn(gs, kind, x, y, rescued, onDefeat);
  return MinibossBrain.spawn(gs, kind, x, y, rescued, onDefeat);
}
