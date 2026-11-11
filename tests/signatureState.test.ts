import { describe, expect, it } from 'vitest';
import { RunState } from '../src/state/RunState';
import { MEMBER_ORDER } from '../src/data/band';
import { SIGNATURE } from '../src/config/gameConfig';

function playing(starter = MEMBER_ORDER[0]) {
  const run = new RunState(starter);
  run.start();
  return run;
}

/** Bring HP to an exact value without a damage event. */
function setHp(run: RunState, hp: number) {
  run.hp = hp;
}

describe('SIGNATURE trigger (first non-lethal hit crossing below 50% HP)', () => {
  it('threshold is 50%', () => {
    expect(SIGNATURE.hpThreshold).toBe(0.5);
  });

  it('does not trigger above the line or exactly on it', () => {
    const run = playing();
    run.damage(run.maxHp * 0.3);
    expect(run.signature).toBe('available');
    setHp(run, run.maxHp * 0.6);
    run.damage(run.maxHp * 0.1); // lands EXACTLY on 50%
    expect(run.hp).toBeCloseTo(run.maxHp * 0.5, 9);
    expect(run.signature).toBe('available');
  });

  it('triggers when a hit goes from >= 50% to strictly below', () => {
    const run = playing();
    setHp(run, run.maxHp * 0.5); // exactly on the line counts as "at least 50%"
    run.damage(1);
    expect(run.hp).toBeLessThan(run.maxHp * 0.5);
    expect(run.signature).toBe('reserved');
    expect(run.signaturePending).toBe(true);
  });

  it('a lethal hit never arms it: death takes precedence', () => {
    const run = playing();
    setHp(run, run.maxHp * 0.55);
    run.mods = { ...run.mods, hitCapFrac: 10 };
    run.damage(run.maxHp * 5);
    expect(run.phase).toBe('defeat');
    expect(run.signature).toBe('available');
    expect(run.signaturePending).toBe(false);
    expect(run.openSignature()).toBe(false);
  });

  it('max-HP changes alone do not count', () => {
    const run = playing();
    setHp(run, run.maxHp * 0.6);
    run.maxHp *= 2; // now at 30% without any damage event
    expect(run.hp / run.maxHp).toBeLessThan(0.5);
    expect(run.signature).toBe('available');
    // already below the line: this hit does not CROSS it
    run.damage(5);
    expect(run.signature).toBe('available');
    // healed back above and crossing again does count (still the first crossing)
    run.heal(run.maxHp);
    expect(run.hp).toBe(run.maxHp);
    run.damage(run.maxHp * 0.3);
    expect(run.signature).toBe('available');
    run.damage(run.maxHp * 0.3);
    expect(run.hp).toBeLessThan(run.maxHp * 0.5);
    expect(run.signature).toBe('reserved');
  });

  it('reserves exactly one opportunity; healing in the meantime creates no second one', () => {
    const run = playing();
    setHp(run, run.maxHp * 0.52);
    run.damage(10);
    expect(run.signature).toBe('reserved');
    run.heal(run.maxHp); // full heal before the overlay opens
    expect(run.signature).toBe('reserved');
    setHp(run, run.maxHp * 0.52);
    run.damage(10);
    expect(run.signature).toBe('reserved');
    expect(run.openSignature()).toBe(true);
    expect(run.openSignature()).toBe(false); // the attempt is consumed on open
    expect(run.signature).toBe('active');
  });

  it.each(['fail', 'timeout', 'skip'] as const)('%s consumes the attempt and grants nothing', (outcome) => {
    const run = playing();
    setHp(run, run.maxHp * 0.5);
    run.damage(1);
    const hp = run.hp;
    run.openSignature();
    expect(run.resolveSignature(outcome)).toBe(true);
    expect(run.signature).toBe('used');
    expect(run.signatureOutcome).toBe(outcome);
    expect(run.hasSignatureReward).toBe(false);
    expect(run.takeSignatureReward()).toBe(false);
    expect(run.hp).toBe(hp); // no extra damage
  });

  it('success pays out exactly once', () => {
    const run = playing();
    setHp(run, run.maxHp * 0.5);
    run.damage(1);
    run.openSignature();
    run.pause('signature');
    run.resolveSignature('success');
    expect(run.resolveSignature('success')).toBe(false);
    run.resume('signature');
    expect(run.takeSignatureReward()).toBe(true);
    expect(run.takeSignatureReward()).toBe(false);
  });

  it('a still-active pause holds the pending reward; only its own pause is released', () => {
    const run = playing();
    setHp(run, run.maxHp * 0.5);
    run.damage(1);
    run.openSignature();
    run.pause('signature');
    run.pause('hidden'); // app backgrounded during the challenge
    run.resolveSignature('success');
    run.resume('signature');
    expect(run.isPaused).toBe(true);
    expect(run.pausedBy('hidden')).toBe(true);
    expect(run.takeSignatureReward()).toBe(false); // held
    expect(run.hasSignatureReward).toBe(true);
    run.resume('hidden');
    expect(run.takeSignatureReward()).toBe(true);
  });

  it('never re-arms within a run: healing, levelling, pausing do not reset it', () => {
    const run = playing();
    setHp(run, run.maxHp * 0.5);
    run.damage(1);
    run.openSignature();
    run.resolveSignature('fail');
    run.heal(run.maxHp);
    run.addXp(100000);
    run.pause('menu');
    run.resume('menu');
    setHp(run, run.maxHp * 0.6);
    run.damage(run.maxHp * 0.2);
    expect(run.hp).toBeLessThan(run.maxHp * 0.5);
    expect(run.signature).toBe('used');
    expect(run.signaturePending).toBe(false);
  });

  it('a new run starts with a fresh opportunity for every possible starter', () => {
    for (const m of MEMBER_ORDER) {
      const run = playing(m);
      expect(run.signature).toBe('available');
      setHp(run, run.maxHp * 0.5);
      run.damage(1);
      expect(run.signature).toBe('reserved');
    }
  });

  it('cannot open after the run is over; resolving twice is ignored', () => {
    const run = playing();
    setHp(run, run.maxHp * 0.5);
    run.damage(1);
    run.lose('time');
    expect(run.signaturePending).toBe(false);
    expect(run.openSignature()).toBe(false);
    expect(run.resolveSignature('success')).toBe(false);
  });

  it('a simultaneous level-up is kept, not lost', () => {
    const run = playing();
    setHp(run, run.maxHp * 0.5);
    run.addXp(30);
    run.damage(1);
    expect(run.signaturePending).toBe(true);
    expect(run.pendingLevelUps).toBeGreaterThan(0);
    const pending = run.pendingLevelUps;
    run.openSignature();
    run.resolveSignature('skip');
    expect(run.pendingLevelUps).toBe(pending);
  });
});
