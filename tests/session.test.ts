import { describe, expect, it } from 'vitest';
import { SIGNATURE } from '../src/config/gameConfig';
import { MEMBER_ORDER } from '../src/data/band';
import { SIGNATURES, signatureSfx } from '../src/data/signatures';
import { buildSfxBank } from '../src/audio/sfxBank';
import { ChallengeSession, maxDuration, sessionTiming, type UiClock } from '../src/signature/session';
import type { SignatureOutcome } from '../src/state/RunState';

class FakeClock implements UiClock {
  t = 100;
  now() {
    return this.t;
  }
}

function setup(inputSeconds = 5) {
  const clock = new FakeClock();
  const done: SignatureOutcome[] = [];
  const s = new ChallengeSession(clock, sessionTiming(inputSeconds), (o) => done.push(o));
  /** Advance the clock in 60 Hz frames, ticking each one. */
  const run = (seconds: number) => {
    const frames = Math.round(seconds * 60);
    for (let i = 0; i < frames; i++) {
      clock.t += 1 / 60;
      s.tick();
    }
  };
  return { clock, s, done, run };
}

describe('challenge timing budget', () => {
  it('every signature fits in seven seconds of foreground time', () => {
    for (const m of MEMBER_ORDER) {
      const t = sessionTiming(SIGNATURES[m].inputSeconds);
      expect(SIGNATURES[m].inputSeconds).toBeLessThanOrEqual(SIGNATURE.maxInputSeconds);
      expect(maxDuration(t)).toBeLessThanOrEqual(7);
    }
    expect(SIGNATURE.introSeconds + SIGNATURE.maxInputSeconds + SIGNATURE.resolveSeconds).toBeLessThanOrEqual(7);
    expect(SIGNATURE.resolveSeconds).toBeLessThanOrEqual(0.6);
  });

  it('an untouched challenge times out and reports once, within the budget', () => {
    const { s, done, run } = setup(6);
    expect(s.phase).toBe('intro');
    expect(s.acceptingInput).toBe(false);
    run(SIGNATURE.introSeconds + 0.02);
    expect(s.phase).toBe('input');
    expect(s.acceptingInput).toBe(true);
    run(6);
    expect(s.phase).toBe('resolve');
    expect(s.outcome).toBe('timeout');
    expect(done).toEqual([]);
    run(SIGNATURE.resolveSeconds + 0.05);
    expect(s.phase).toBe('done');
    expect(done).toEqual(['timeout']);
    expect(s.activeTime).toBeLessThanOrEqual(7);
    run(3);
    expect(done).toEqual(['timeout']); // never reports twice
  });

  it('finishes early on success', () => {
    const { s, done, run } = setup(5);
    run(0.4);
    run(1);
    expect(s.finish('success')).toBe(true);
    expect(s.finish('fail')).toBe(false); // first outcome wins
    expect(s.acceptingInput).toBe(false);
    run(SIGNATURE.resolveSeconds + 0.05);
    expect(done).toEqual(['success']);
    expect(s.activeTime).toBeLessThan(2.2);
  });

  it('cannot succeed during the intro; skip works at any time without confirmation', () => {
    const a = setup();
    expect(a.s.finish('success')).toBe(false);
    expect(a.s.skip()).toBe(true);
    a.run(SIGNATURE.skipResolveSeconds + 0.05);
    expect(a.done).toEqual(['skip']);
    const b = setup();
    b.run(1);
    expect(b.s.skip()).toBe(true);
    expect(b.s.skip()).toBe(false);
    b.run(0.5);
    expect(b.done).toEqual(['skip']);
  });

  it('the countdown fraction runs 1 → 0 over the input window only', () => {
    const { s, run } = setup(5);
    expect(s.inputFractionLeft).toBe(1);
    run(SIGNATURE.introSeconds);
    run(2.5);
    expect(s.inputFractionLeft).toBeCloseTo(0.5, 1);
    expect(s.inputSecondsLeft).toBeCloseTo(2.5, 1);
  });
});

describe('pause / background handling', () => {
  it.each(['intro', 'input', 'resolve'] as const)('time frozen while paused in the %s phase is not counted', (phase) => {
    const { clock, s, done, run } = setup(5);
    if (phase !== 'intro') run(SIGNATURE.introSeconds + 0.1);
    if (phase === 'resolve') {
      run(1);
      s.finish('success');
      run(0.1);
    }
    expect(s.phase).toBe(phase);
    const before = { active: s.activeTime, input: s.inputTime, resolve: s.resolveTime };
    s.pause();
    expect(s.acceptingInput).toBe(false);
    // 10 minutes in the background, with and without ticks arriving
    clock.t += 300;
    s.tick();
    run(300);
    expect(s.phase).toBe(phase);
    expect(s.activeTime).toBe(before.active);
    expect(s.inputTime).toBe(before.input);
    expect(s.resolveTime).toBe(before.resolve);
    expect(done).toEqual([]);
    s.resume();
    s.tick(); // the first tick after resume does not swallow the away time
    expect(s.activeTime).toBeCloseTo(before.active, 6);
    run(7);
    expect(done).toHaveLength(1);
    expect(s.activeTime).toBeLessThanOrEqual(7);
  });

  it('a missed lifecycle event cannot burn the whole window in one step', () => {
    const { clock, s, run } = setup(5);
    run(SIGNATURE.introSeconds + 0.1);
    const left = s.inputSecondsLeft;
    clock.t += 30; // a 30 s stall with no pause() call
    s.tick();
    expect(left - s.inputSecondsLeft).toBeLessThanOrEqual(SIGNATURE.maxClockStep + 1e-9);
    expect(s.phase).toBe('input');
  });

  it('a disposed session never reports (no reward in another screen or run)', () => {
    const { s, done, run } = setup(5);
    run(1);
    s.finish('success');
    s.dispose();
    run(5);
    expect(done).toEqual([]);
    expect(s.finish('fail')).toBe(false);
    expect(s.skip()).toBe(false);
  });

  it('a clock that goes backwards or stands still is harmless', () => {
    const { clock, s } = setup(5);
    clock.t -= 50;
    expect(s.tick()).toBe(0);
    expect(s.tick()).toBe(0);
    expect(s.activeTime).toBe(0);
  });
});

describe('SFX dispatch', () => {
  const bank = buildSfxBank(8000);

  it('every cue for every member maps to a sound that exists in the bank', () => {
    for (const m of MEMBER_ORDER) {
      const total = m === 'drums' ? 8 : m === 'bass' ? 1 : m === 'vocals' ? 3 : 4;
      const cues = [
        { type: 'open' } as const,
        { type: 'charge' } as const,
        { type: 'ready' } as const,
        { type: 'reject' } as const,
        { type: 'success' } as const,
        { type: 'fail' } as const,
        ...Array.from({ length: total }, (_, i) => ({ type: 'accept', step: i + 1, total }) as const),
      ];
      for (const c of cues) {
        const call = signatureSfx(m, c);
        expect(bank[call.name], `${m}/${c.type}`).toBeInstanceOf(Float32Array);
        expect(bank[call.name].length).toBeGreaterThan(10);
        expect(call.volume).toBeGreaterThan(0);
        expect(call.volume).toBeLessThanOrEqual(1);
        expect(call.rate).toBeGreaterThan(0.4);
        expect(call.rate).toBeLessThan(3);
      }
    }
  });

  it('accepted steps sound like the instrument', () => {
    expect(signatureSfx('lead', { type: 'accept', step: 1, total: 4 }).name).toBe('sigFret');
    expect(signatureSfx('rhythm', { type: 'accept', step: 2, total: 4 }).name).toBe('chord');
    expect(signatureSfx('bass', { type: 'accept', step: 1, total: 1 }).name).toBe('bassPulse');
    expect(signatureSfx('drums', { type: 'accept', step: 1, total: 8 }).name).toBe('kick');
    expect(signatureSfx('drums', { type: 'accept', step: 2, total: 8 }).name).toBe('sigTom');
    expect(signatureSfx('drums', { type: 'accept', step: 8, total: 8 }).name).toBe('snare');
    expect(signatureSfx('vocals', { type: 'accept', step: 3, total: 3 }).name).toBe('sigVox');
  });

  it('steps climb in pitch; accept / reject / success / fail are all distinct', () => {
    const rates = [1, 2, 3, 4].map((step) => signatureSfx('lead', { type: 'accept', step, total: 4 }).rate);
    expect([...rates].sort((a, b) => a - b)).toEqual(rates);
    expect(new Set(rates).size).toBe(4);
    for (const m of MEMBER_ORDER) {
      const names = new Set([
        signatureSfx(m, { type: 'accept', step: 1, total: 4 }).name,
        signatureSfx(m, { type: 'reject' }).name,
        signatureSfx(m, { type: 'success' }).name,
        signatureSfx(m, { type: 'fail' }).name,
      ]);
      expect(names.size).toBe(4);
    }
  });

  it('new sounds are finite and not silent', () => {
    for (const name of ['sigOpen', 'sigFret', 'sigCharge', 'sigTom', 'sigVox', 'sigBad', 'sigWin', 'sigFail'] as const) {
      const b = bank[name];
      let peak = 0;
      for (let i = 0; i < b.length; i++) {
        expect(Number.isFinite(b[i])).toBe(true);
        peak = Math.max(peak, Math.abs(b[i]));
      }
      expect(peak).toBeGreaterThan(0.2);
      expect(peak).toBeLessThanOrEqual(1);
    }
  });
});

describe('definitions', () => {
  it('there is exactly one signature per possible starter, each a different kind', () => {
    expect(Object.keys(SIGNATURES).sort()).toEqual([...MEMBER_ORDER].sort());
    expect(new Set(MEMBER_ORDER.map((m) => SIGNATURES[m].kind)).size).toBe(5);
    for (const m of MEMBER_ORDER) {
      expect(SIGNATURES[m].member).toBe(m);
      expect(SIGNATURES[m].name).toMatch(/^[A-Z ]+$/);
      expect(SIGNATURES[m].keys.length).toBeGreaterThan(3); // a keyboard alternative is documented
    }
  });

  it('rewards are bounded', () => {
    const r = SIGNATURE.rewards;
    expect(r.bass.healFrac).toBeCloseTo(0.18);
    expect(r.vocals.healFrac).toBeCloseTo(0.25);
    expect(r.vocals.damageTakenMul).toBeGreaterThan(0); // never invulnerable
    expect(r.vocals.wardSeconds).toBeLessThanOrEqual(6);
    expect(r.lead.maxTargets).toBeLessThanOrEqual(12);
    for (const k of ['lead', 'rhythm', 'bass', 'drums'] as const) expect(r[k].bossMul).toBeLessThan(1);
    expect(SIGNATURE.reentryGrace).toBeLessThanOrEqual(1);
  });
});
