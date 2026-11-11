import { describe, expect, it } from 'vitest';
import { SIGNATURES, type HoldDef, type PulseDef, type SequenceDef, type StrumDef, type TraceDef } from '../src/data/signatures';
import { HoldRecognizer, PulseRecognizer, SequenceRecognizer, StrumRecognizer, TraceRecognizer, segmentDistance } from '../src/signature/gestures';

const traceDef = SIGNATURES.lead as TraceDef;
const strumDef = SIGNATURES.rhythm as StrumDef;
const holdDef = SIGNATURES.bass as HoldDef;
const seqDef = SIGNATURES.drums as SequenceDef;
const pulseDef = SIGNATURES.vocals as PulseDef;

/** Node centres on a 340 x 220 CSS px pad. */
const W = 340;
const H = 220;
const nodes = traceDef.nodes.map((n) => ({ x: n.x * W, y: n.y * H }));

describe('VEX — trace four nodes in one drag', () => {
  const make = () => new TraceRecognizer(nodes, traceDef.hitRadius);

  it('completes when dragged through 1→2→3→4', () => {
    const r = make();
    expect(r.down(1, nodes[0].x, nodes[0].y)).toEqual({ accepted: 1 });
    expect(r.move(1, nodes[1].x, nodes[1].y)).toEqual({ accepted: 2 });
    expect(r.move(1, nodes[2].x + 5, nodes[2].y - 5)).toEqual({ accepted: 3 });
    expect(r.move(1, nodes[3].x, nodes[3].y)).toEqual({ accepted: 4, complete: true });
    expect(r.done).toBe(true);
  });

  it('catches a fast swipe whose samples straddle a node', () => {
    const r = make();
    r.down(1, nodes[0].x, nodes[0].y);
    // one big jump that passes straight over node 2 and ends beyond it
    const beyond = { x: nodes[1].x + (nodes[1].x - nodes[0].x) * 0.5, y: nodes[1].y + (nodes[1].y - nodes[0].y) * 0.5 };
    expect(segmentDistance(nodes[1], nodes[0], beyond)).toBeLessThan(1);
    expect(r.move(1, beyond.x, beyond.y)).toEqual({ accepted: 2 });
  });

  it('must start on node 1', () => {
    const r = make();
    expect(r.down(1, nodes[2].x, nodes[2].y)).toEqual({ rejected: 'start' });
    expect(r.tracing).toBe(false);
    expect(r.move(1, nodes[1].x, nodes[1].y)).toBeNull();
  });

  it('out-of-order node resets the trace', () => {
    const r = make();
    r.down(1, nodes[0].x, nodes[0].y);
    expect(r.move(1, nodes[2].x, nodes[2].y)).toEqual({ rejected: 'order' });
    expect(r.progress).toBe(0);
    expect(r.tracing).toBe(false);
    // recoverable: start again
    expect(r.down(2, nodes[0].x, nodes[0].y)).toEqual({ accepted: 1 });
  });

  it('lifting early cancels; revisiting a reached node is ignored', () => {
    const r = make();
    r.down(1, nodes[0].x, nodes[0].y);
    r.move(1, nodes[1].x, nodes[1].y);
    expect(r.move(1, nodes[0].x, nodes[0].y)).toBeNull(); // duplicate node: no effect
    expect(r.progress).toBe(2);
    expect(r.up(1)).toEqual({ rejected: 'cancelled' });
    expect(r.progress).toBe(0);
  });

  it('ignores other pointers (a finger held before the overlay, a second touch)', () => {
    const r = make();
    expect(r.move(7, nodes[0].x, nodes[0].y)).toBeNull(); // never went down here
    r.down(1, nodes[0].x, nodes[0].y);
    expect(r.down(2, nodes[0].x, nodes[0].y)).toBeNull();
    expect(r.move(2, nodes[1].x, nodes[1].y)).toBeNull();
    expect(r.up(2)).toBeNull();
    expect(r.progress).toBe(1);
  });

  it('keyboard: 1 2 3 4 in order; a wrong digit resets', () => {
    const r = make();
    expect(r.key(1)).toEqual({ accepted: 1 });
    expect(r.key(3)).toEqual({ rejected: 'order' });
    expect(r.key(2)).toEqual({ rejected: 'start' });
    r.key(1);
    r.key(2);
    r.key(3);
    expect(r.key(4)).toEqual({ accepted: 4, complete: true });
    expect(r.key(1)).toBeNull();
  });

  it('targets are comfortably sized and spaced on a phone-width pad', () => {
    expect(traceDef.hitRadius * 2).toBeGreaterThanOrEqual(56);
    for (let i = 1; i < nodes.length; i++) {
      const d = Math.hypot(nodes[i].x - nodes[i - 1].x, nodes[i].y - nodes[i - 1].y);
      expect(d).toBeGreaterThan(traceDef.hitRadius * 2);
    }
  });
});

describe('ASH — four separate upward strums', () => {
  const make = () => new StrumRecognizer(strumDef);
  const strumUp = (r: StrumRecognizer, id: number, x = 150) => {
    r.down(id, x, 200);
    const res = r.move(id, x + 6, 200 - strumDef.minTravel - 2);
    r.up(id);
    return res;
  };

  it('four fresh upward presses complete it', () => {
    const r = make();
    expect(strumUp(r, 1)).toEqual({ accepted: 1 });
    expect(strumUp(r, 1)).toEqual({ accepted: 2 });
    expect(strumUp(r, 2)).toEqual({ accepted: 3 });
    expect(strumUp(r, 1)).toEqual({ accepted: 4, complete: true });
  });

  it('one long stroke counts once, however far it travels', () => {
    const r = make();
    r.down(1, 150, 400);
    expect(r.move(1, 150, 400 - strumDef.minTravel)).toEqual({ accepted: 1 });
    for (let y = 340; y > -400; y -= 20) expect(r.move(1, 150, y)).toBeNull();
    expect(r.up(1)).toBeNull();
    expect(r.count).toBe(1);
  });

  it('rejects sideways and downward movement', () => {
    const r = make();
    r.down(1, 100, 200);
    expect(r.move(1, 100 + strumDef.minTravel, 195)).toEqual({ rejected: 'direction' });
    expect(r.move(1, 100, 100)).toBeNull(); // press already spent
    r.up(1);
    r.down(2, 100, 200);
    expect(r.move(2, 100, 200 + strumDef.backTolerance)).toEqual({ rejected: 'direction' });
    r.up(2);
    // steep diagonal: enough upward travel but too much sideways drift
    r.down(3, 100, 200);
    expect(r.move(3, 100 + strumDef.minTravel * 1.2, 200 - strumDef.minTravel)).toEqual({ rejected: 'direction' });
    expect(r.count).toBe(0);
  });

  it('a tap is too short; unknown pointers are ignored; cancel is silent', () => {
    const r = make();
    r.down(1, 100, 200);
    expect(r.up(1)).toEqual({ rejected: 'short' });
    expect(r.move(9, 100, 0)).toBeNull();
    expect(r.up(9)).toBeNull();
    r.down(2, 100, 200);
    r.cancel(2);
    expect(r.up(2)).toBeNull();
  });

  it('keyboard presses count one each', () => {
    const r = make();
    r.key();
    r.key();
    r.key();
    expect(r.key()).toEqual({ accepted: 4, complete: true });
    expect(r.key()).toBeNull();
  });

  it('swipe distance is tuned for a thumb, not a mouse', () => {
    expect(strumDef.minTravel).toBeGreaterThanOrEqual(36);
    expect(strumDef.minTravel).toBeLessThanOrEqual(72);
  });
});

describe('GRAVE — hold to charge, release in the window', () => {
  const make = () => new HoldRecognizer(holdDef);
  const mid = (holdDef.windowStart + holdDef.windowEnd) / 2;

  it('release inside the window succeeds', () => {
    const r = make();
    expect(r.down(1, 0.2)).toEqual({ charging: true });
    expect(r.tick(0.2 + holdDef.windowStart - 0.05)).toBeNull();
    expect(r.tick(0.2 + holdDef.windowStart + 0.01)).toEqual({ ready: true });
    expect(r.tick(0.2 + mid)).toBeNull(); // announced once
    expect(r.inWindow(0.2 + mid)).toBe(true);
    expect(r.up(1, 0.2 + mid)).toEqual({ accepted: 1, complete: true });
  });

  it('early release fizzles and can be retried', () => {
    const r = make();
    r.down(1, 0);
    expect(r.up(1, holdDef.windowStart - 0.2)).toEqual({ rejected: 'early' });
    expect(r.holding).toBe(false);
    r.down(1, 2);
    expect(r.up(1, 2 + mid)).toEqual({ accepted: 1, complete: true });
  });

  it('holding past the window fizzles without waiting for the release', () => {
    const r = make();
    r.down(1, 0);
    r.tick(holdDef.windowStart + 0.01);
    expect(r.tick(holdDef.windowEnd + 0.01)).toEqual({ rejected: 'late' });
    expect(r.holding).toBe(false);
    expect(r.up(1, holdDef.windowEnd + 0.2)).toBeNull();
  });

  it('auto-repeat / a second finger while holding is ignored', () => {
    const r = make();
    r.down('key', 0);
    expect(r.down('key', 0.4)).toBeNull();
    expect(r.down(5, 0.5)).toBeNull();
    expect(r.up(5, 0.6)).toBeNull();
    expect(r.heldFor(1)).toBeCloseTo(1, 9); // the original press keeps its start time
  });

  it('the window is generous and the meter tracks the hold', () => {
    expect(holdDef.windowEnd - holdDef.windowStart).toBeGreaterThanOrEqual(0.8);
    const r = make();
    r.down(1, 0);
    expect(r.charge(holdDef.windowEnd / 2)).toBeCloseTo(0.5, 9);
    expect(r.charge(99)).toBe(1);
    r.cancel();
    expect(r.charge(1)).toBe(0);
  });
});

describe('RIOT — eight numbered pads in order', () => {
  it('uses eight distinct positions', () => {
    expect(seqDef.cells).toHaveLength(8);
    expect(new Set(seqDef.cells).size).toBe(8);
    expect(Math.min(...seqDef.cells)).toBe(0);
    expect(Math.max(...seqDef.cells)).toBe(7);
  });

  it('only the current pad counts', () => {
    const r = new SequenceRecognizer(seqDef);
    expect(r.tap(0)).toEqual({ accepted: 1 });
    expect(r.tap(0)).toEqual({ rejected: 'duplicate' });
    expect(r.tap(3)).toEqual({ rejected: 'order' });
    expect(r.progress).toBe(1); // progress kept: recoverable inside the same deadline
    for (let i = 1; i < 7; i++) expect(r.tap(i)).toEqual({ accepted: i + 1 });
    expect(r.tap(7)).toEqual({ accepted: 8, complete: true });
    expect(r.tap(7)).toBeNull();
    expect(r.tap(99)).toBeNull();
  });

  it('maps grid cells to steps', () => {
    const r = new SequenceRecognizer(seqDef);
    seqDef.cells.forEach((cell, step) => expect(r.stepAtCell(cell)).toBe(step));
  });
});

describe('NYX — three converging pulses', () => {
  const make = () => new PulseRecognizer(pulseDef);
  const [t0, t1, t2, t3] = pulseDef.times;

  it('landing three pulses completes', () => {
    const r = make();
    expect(r.tap(t0 + 0.05)).toEqual({ accepted: 1 });
    expect(r.tap(t1 - pulseDef.window + 0.01)).toEqual({ accepted: 2 });
    expect(r.tap(t2 + pulseDef.window - 0.01)).toEqual({ accepted: 3, complete: true });
    expect(r.tap(t3)).toBeNull();
  });

  it('one mistake is forgiven (four pulses, three needed)', () => {
    const r = make();
    r.tap(t0);
    expect(r.tick(t1 + pulseDef.window + 0.01)).toEqual({ rejected: 'missed' }); // let pulse 2 go by
    expect(r.tap(t2)).toEqual({ accepted: 2 });
    expect(r.tap(t3)).toEqual({ accepted: 3, complete: true });
  });

  it('an off-key tap spoils the coming pulse, so mashing cannot win', () => {
    const r = make();
    let failed = false;
    for (let t = 0; t < 6 && !failed; t += 0.1) {
      const res = r.tap(t);
      if (res?.failed) failed = true;
    }
    expect(failed).toBe(true);
    expect(r.done).toBe(false);
  });

  it('a pulse cannot be hit twice', () => {
    const r = make();
    expect(r.tap(t0)).toEqual({ accepted: 1 });
    const again = r.tap(t0 + 0.01);
    expect(again?.rejected).toBe('timing');
    expect(r.hits).toBe(1);
  });

  it('fails early once three can no longer be landed', () => {
    const r = make();
    expect(r.tick(t0 + pulseDef.window + 0.01)).toEqual({ rejected: 'missed' });
    const res = r.tick(t1 + pulseDef.window + 0.01);
    expect(res).toEqual({ rejected: 'missed', failed: true });
    expect(r.tap(t2)).toBeNull();
  });

  it('windows are generous, visible ahead of time, and fit the input window', () => {
    expect(pulseDef.window * 2).toBeGreaterThanOrEqual(0.4);
    expect(pulseDef.times.length).toBe(pulseDef.needed + 1);
    expect(pulseDef.times[pulseDef.times.length - 1] + pulseDef.window).toBeLessThan(pulseDef.inputSeconds);
    const r = make();
    expect(r.approachOf(0, t0 - pulseDef.approach - 0.1)).toBe(-1);
    expect(r.approachOf(0, t0 - pulseDef.approach / 2)).toBeCloseTo(0.5, 6);
    expect(r.approachOf(0, t0)).toBeCloseTo(1, 6);
    expect(r.open(t0)).toBe(true);
    expect(r.open(t0 + pulseDef.window + 0.05)).toBe(false);
  });
});
