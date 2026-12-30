import { describe, expect, it, vi } from 'vitest';
import { BackStack, routeBack } from '../src/platform/back';
import { detectPlatform } from '../src/platform/detect';
import { HAPTIC_SPECS, HapticGate, RESULT_CUES, patternMs } from '../src/platform/hapticGate';
import { createHapticEngine, nativeHapticBackend, webHapticBackend, type HapticBackend, type NativeHapticsPlugin } from '../src/platform/haptics';
import { loadApp, loadHaptics, loadPreferences } from '../src/platform/plugins';
import { LifecycleHub, combineLifecycle, reduceLifecycle, type LifecycleSignal } from '../src/platform/lifecycle';
import { watchSafeArea } from '../src/platform/safeArea';
import { createPlatformService, type AppPluginLike, type PlatformHost } from '../src/platform/service';
import { createStorageMirror, type PreferencesLike } from '../src/platform/storage';
import type { HapticCue, LifecycleState } from '../src/platform/types';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

class MemoryStorage {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
}

class FakePreferences implements PreferencesLike {
  map = new Map<string, string>();
  log: string[] = [];
  failing = false;
  async get({ key }: { key: string }) {
    if (this.failing) throw new Error('prefs down');
    return { value: this.map.has(key) ? this.map.get(key)! : null };
  }
  async set({ key, value }: { key: string; value: string }) {
    if (this.failing) throw new Error('prefs down');
    await tick();
    this.log.push(`${key}=${value}`);
    this.map.set(key, value);
  }
  async keys() {
    if (this.failing) throw new Error('prefs down');
    return { keys: [...this.map.keys()] };
  }
}

// ---------------------------------------------------------------- detection
describe('platform detection', () => {
  it('is web without a Capacitor global (node, plain browsers)', () => {
    expect(detectPlatform({})).toBe('web');
    expect(detectPlatform(undefined)).toBe('web');
    expect(detectPlatform(globalThis)).toBe('web');
  });

  it('reads the native bridge global', () => {
    expect(detectPlatform({ Capacitor: { getPlatform: () => 'android', isNativePlatform: () => true } })).toBe('android');
    expect(detectPlatform({ Capacitor: { getPlatform: () => 'ios', isNativePlatform: () => true } })).toBe('ios');
  });

  it('treats the web build of @capacitor/core, unknown ids and throwing globals as web', () => {
    expect(detectPlatform({ Capacitor: { getPlatform: () => 'web', isNativePlatform: () => false } })).toBe('web');
    expect(detectPlatform({ Capacitor: { getPlatform: () => 'android', isNativePlatform: () => false } })).toBe('web');
    expect(detectPlatform({ Capacitor: { getPlatform: () => 'electron', isNativePlatform: () => true } })).toBe('web');
    expect(
      detectPlatform({
        Capacitor: {
          getPlatform: () => {
            throw new Error('boom');
          },
        },
      }),
    ).toBe('web');
  });
});

// ------------------------------------------------------------------ haptics
describe('haptic specs', () => {
  const cues = Object.keys(HAPTIC_SPECS) as HapticCue[];

  it('covers every cue with a short, valid web pattern and a native effect', () => {
    expect(cues.sort()).toEqual(['accept', 'breakdown', 'defeat', 'failure', 'heavy', 'hurt', 'reject', 'rescue', 'success', 'tap', 'victory'].sort());
    for (const cue of cues) {
      const spec = HAPTIC_SPECS[cue];
      expect(spec.web.length % 2).toBe(1); // ends on a vibration, not a pause
      expect(spec.web.every((v) => v > 0)).toBe(true);
      expect(patternMs(spec.web)).toBeLessThanOrEqual(400);
      expect(spec.nativeMs).toBeGreaterThan(0);
      expect(['impact', 'notification']).toContain(spec.native.kind);
    }
  });

  it('result cues outrank ticks; accept and reject are distinguishable', () => {
    for (const cue of cues) {
      expect(HAPTIC_SPECS[cue].priority > 0).toBe(RESULT_CUES.includes(cue));
    }
    expect(HAPTIC_SPECS.accept.web).not.toEqual(HAPTIC_SPECS.reject.web);
    expect(HAPTIC_SPECS.accept.native).not.toEqual(HAPTIC_SPECS.reject.native);
    expect(HAPTIC_SPECS.success.native).not.toEqual(HAPTIC_SPECS.failure.native);
  });
});

describe('haptic gate', () => {
  it('drops cues inside the minimum interval instead of queueing them', () => {
    let t = 1000;
    const gate = new HapticGate(() => t, 50);
    expect(gate.admit(0, 10)).toBe(true);
    t += 20;
    expect(gate.admit(0, 10)).toBe(false);
    t += 29;
    expect(gate.admit(0, 10)).toBe(false);
    t += 1; // exactly the interval
    expect(gate.admit(0, 10)).toBe(true);
    // The dropped cues were not remembered: nothing is pending.
    t += 50;
    expect(gate.admit(0, 10)).toBe(true);
  });

  it('never overlaps: a long effect blocks ticks until it has finished', () => {
    let t = 0;
    const gate = new HapticGate(() => t, 50);
    expect(gate.admit(1, 200)).toBe(true);
    t = 120;
    expect(gate.admit(0, 10)).toBe(false);
    t = 199;
    expect(gate.admit(0, 10)).toBe(false);
    t = 200;
    expect(gate.admit(0, 10)).toBe(true);
  });

  it('lets a result pre-empt a tick that just fired, but not another result', () => {
    let t = 0;
    const gate = new HapticGate(() => t, 50);
    expect(gate.admit(0, 12)).toBe(true);
    t = 3;
    expect(gate.admit(1, 100)).toBe(true); // pre-empts the tick
    t = 10;
    expect(gate.admit(1, 100)).toBe(false); // equal priority: dropped
    expect(gate.admit(0, 12)).toBe(false); // tick cannot interrupt a result
    t = 20;
    expect(gate.admit(2, 150)).toBe(true); // breakdown/victory/defeat outrank plain results
    t = 169;
    expect(gate.admit(1, 100)).toBe(false);
    t = 170;
    expect(gate.admit(0, 12)).toBe(true);
  });

  it('recovers if the clock jumps backwards', () => {
    let t = 10_000;
    const gate = new HapticGate(() => t, 50);
    expect(gate.admit(2, 300)).toBe(true);
    t = 5;
    expect(gate.admit(0, 10)).toBe(true);
  });
});

describe('haptic engine', () => {
  const setup = (backend: Partial<HapticBackend> & { play: HapticBackend['play'] }) => {
    const clock = { t: 0 };
    const engine = createHapticEngine({ duration: (s) => patternMs(s.web), ...backend }, new HapticGate(() => clock.t, 50));
    return { engine, clock };
  };

  it('fires through the gate and respects the enabled flag', () => {
    const played: HapticCue[] = [];
    const cancel = vi.fn();
    const { engine, clock } = setup({ play: (_s, cue) => void played.push(cue), cancel });
    engine.fire('tap');
    engine.fire('tap'); // same instant: dropped
    clock.t = 60;
    engine.fire('accept');
    engine.setEnabled(false);
    expect(cancel).toHaveBeenCalledTimes(1);
    clock.t = 500;
    engine.fire('victory');
    engine.setEnabled(true);
    engine.fire('reject');
    expect(played).toEqual(['tap', 'accept', 'reject']);
  });

  it('a result cue cuts through a tick burst', () => {
    const played: HapticCue[] = [];
    const { engine, clock } = setup({ play: (_s, cue) => void played.push(cue) });
    for (let i = 0; i < 10; i++) {
      clock.t = i * 5;
      engine.fire('accept');
    }
    clock.t = 47;
    engine.fire('success');
    expect(played).toEqual(['accept', 'success']);
  });

  it('never throws and never leaks a rejection, whatever the backend does', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      const sync = setup({
        play: () => {
          throw new Error('vibrate exploded');
        },
      });
      expect(() => sync.engine.fire('hurt')).not.toThrow();
      const rejecting = setup({ play: () => Promise.reject(new Error('native said no')) });
      expect(rejecting.engine.fire('heavy')).toBeUndefined();
      const cancelThrows = setup({
        play: () => undefined,
        cancel: () => {
          throw new Error('no vibrator');
        },
      });
      expect(() => cancelThrows.engine.setEnabled(false)).not.toThrow();
      // @ts-expect-error unknown cues from untyped callers are ignored
      expect(() => sync.engine.fire('nonsense')).not.toThrow();
      await tick();
      await tick();
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  it('does not wait for a slow backend (fire returns synchronously)', () => {
    let resolved = false;
    const { engine } = setup({
      play: () =>
        new Promise<void>((r) =>
          setTimeout(() => {
            resolved = true;
            r();
          }, 50),
        ),
    });
    engine.fire('breakdown');
    expect(resolved).toBe(false);
  });

  it('web backend: vibrates with the pattern, tolerates missing or throwing vibrate', () => {
    const vibrate = vi.fn(() => true);
    const web = webHapticBackend(() => ({ vibrate }));
    web.play(HAPTIC_SPECS.reject, 'reject');
    expect(vibrate).toHaveBeenCalledWith([...HAPTIC_SPECS.reject.web]);
    web.cancel!();
    expect(vibrate).toHaveBeenLastCalledWith(0);
    expect(() => webHapticBackend(() => ({})).play(HAPTIC_SPECS.tap, 'tap')).not.toThrow();
    expect(() => webHapticBackend(() => undefined).play(HAPTIC_SPECS.tap, 'tap')).not.toThrow();

    const throwing = createHapticEngine(
      webHapticBackend(() => ({
        vibrate: () => {
          throw new Error('NotAllowedError');
        },
      })),
      new HapticGate(() => 0),
    );
    expect(() => throwing.fire('tap')).not.toThrow();
  });

  it('native backend: maps cues to impact / notification and drops until the plugin is loaded', () => {
    const calls: string[] = [];
    let plugin: NativeHapticsPlugin | null = null;
    const native = nativeHapticBackend(() => plugin);
    expect(native.play(HAPTIC_SPECS.tap, 'tap')).toBeUndefined();
    plugin = {
      impact: async ({ style }) => void calls.push(`impact:${style}`),
      notification: async ({ type }) => void calls.push(`notification:${type}`),
    };
    for (const cue of ['tap', 'hurt', 'heavy', 'success', 'failure', 'defeat'] as HapticCue[]) native.play(HAPTIC_SPECS[cue], cue);
    expect(calls).toEqual(['impact:LIGHT', 'impact:MEDIUM', 'impact:HEAVY', 'notification:SUCCESS', 'notification:ERROR', 'notification:WARNING']);
    expect(native.duration(HAPTIC_SPECS.defeat)).toBe(HAPTIC_SPECS.defeat.nativeMs);
  });
});

// ---------------------------------------------------------------- lifecycle
describe('lifecycle reducer', () => {
  const run = (signals: LifecycleSignal[], initial = {}) => {
    const hub = new LifecycleHub(initial);
    const seen: LifecycleState[] = [];
    hub.on((s) => seen.push(s));
    for (const s of signals) hub.push(s);
    return { hub, seen };
  };
  const alternates = (seen: LifecycleState[]) => seen.every((s, i) => i === 0 || s !== seen[i - 1]);

  it('is foreground only when no source objects', () => {
    const base = { documentHidden: false, appInactive: false, appPaused: false };
    expect(combineLifecycle(base)).toBe('foreground');
    expect(combineLifecycle({ ...base, documentHidden: true })).toBe('background');
    expect(combineLifecycle({ ...base, appInactive: true })).toBe('background');
    expect(combineLifecycle({ ...base, appPaused: true })).toBe('background');
    // No-op signals return the same object (cheap to compare).
    expect(reduceLifecycle(base, { source: 'document', hidden: false })).toBe(base);
  });

  it('collapses duplicate events from every source into one transition each way', () => {
    // What a real background/foreground round trip looks like on Android (and with
    // @capacitor/app's web implementation, which re-derives its events from visibilitychange).
    const { seen, hub } = run([
      { source: 'app-pause', paused: true },
      { source: 'document', hidden: true },
      { source: 'app-state', active: false },
      { source: 'document', hidden: true },
      { source: 'app-state', active: false },
      { source: 'app-state', active: true },
      { source: 'app-pause', paused: false },
      { source: 'document', hidden: false },
      { source: 'document', hidden: false },
      { source: 'app-state', active: true },
    ]);
    expect(seen).toEqual(['background', 'foreground']);
    expect(hub.state).toBe('foreground');
  });

  it('keeps strict alternation when sources arrive out of order', () => {
    const orders: LifecycleSignal[][] = [
      // document first, native later
      [
        { source: 'document', hidden: true },
        { source: 'app-pause', paused: true },
        { source: 'app-state', active: false },
        { source: 'document', hidden: false },
        { source: 'app-state', active: true },
        { source: 'app-pause', paused: false },
      ],
      // native "resume" overtakes the document becoming visible
      [
        { source: 'app-state', active: false },
        { source: 'document', hidden: true },
        { source: 'app-state', active: true },
        { source: 'document', hidden: false },
      ],
      // a stale native "pause" is delivered only after the page is visible again
      [
        { source: 'document', hidden: true },
        { source: 'document', hidden: false },
        { source: 'app-pause', paused: true },
        { source: 'app-pause', paused: false },
      ],
      // "foreground" reports with nothing to undo
      [
        { source: 'app-pause', paused: false },
        { source: 'app-state', active: true },
        { source: 'document', hidden: false },
        { source: 'app-pause', paused: true },
      ],
    ];
    for (const signals of orders) {
      const { seen } = run(signals);
      expect(seen.length).toBeGreaterThan(0);
      expect(seen[0]).toBe('background');
      expect(alternates(seen)).toBe(true);
    }
    // The app only counts as foreground once EVERY source agrees.
    const { seen, hub } = run(orders[0].slice(0, 5));
    expect(seen).toEqual(['background']);
    expect(hub.state).toBe('background');
  });

  it('starts in the background when the document is hidden at startup', () => {
    const { hub, seen } = run(
      [
        { source: 'document', hidden: true }, // duplicate of the initial state
        { source: 'app-state', active: true },
        { source: 'document', hidden: false },
      ],
      { documentHidden: true },
    );
    expect(seen).toEqual(['foreground']); // first thing a listener hears is the return to foreground
    expect(hub.state).toBe('foreground');
    expect(new LifecycleHub({ documentHidden: true }).state).toBe('background');
  });

  it('unsubscribes cleanly and isolates throwing listeners', () => {
    const hub = new LifecycleHub();
    const seen: LifecycleState[] = [];
    hub.on(() => {
      throw new Error('listener bug');
    });
    const off = hub.on((s) => seen.push(s));
    expect(hub.push({ source: 'document', hidden: true })).toBe('background');
    expect(hub.push({ source: 'document', hidden: true })).toBeNull();
    off();
    off();
    hub.push({ source: 'document', hidden: false });
    expect(seen).toEqual(['background']);
  });
});

// --------------------------------------------------------------------- back
describe('back routing', () => {
  it('consults handlers newest-first and stops at the first that consumes', () => {
    const stack = new BackStack();
    const order: string[] = [];
    stack.add(() => (order.push('oldest'), true));
    stack.add(() => (order.push('middle'), true));
    stack.add(() => (order.push('newest'), false));
    expect(stack.dispatch()).toBe(true);
    expect(order).toEqual(['newest', 'middle']);
  });

  it('minimizes (never exits) only when nothing consumed the press', () => {
    const stack = new BackStack();
    const minimize = vi.fn(async () => undefined);
    expect(routeBack(stack, minimize)).toBe(false);
    expect(minimize).toHaveBeenCalledTimes(1);

    const off = stack.add(() => true);
    expect(routeBack(stack, minimize)).toBe(true);
    expect(minimize).toHaveBeenCalledTimes(1);
    off();
    off(); // idempotent
    expect(stack.size).toBe(0);
    routeBack(stack, minimize);
    expect(minimize).toHaveBeenCalledTimes(2);
  });

  it('survives throwing handlers and a failing minimize', async () => {
    const stack = new BackStack();
    const reached = vi.fn(() => true);
    stack.add(reached);
    stack.add(() => {
      throw new Error('handler bug');
    });
    expect(stack.dispatch()).toBe(true);
    expect(reached).toHaveBeenCalled();

    const empty = new BackStack();
    expect(() => routeBack(empty, () => Promise.reject(new Error('not implemented')))).not.toThrow();
    expect(() =>
      routeBack(empty, () => {
        throw new Error('sync failure');
      }),
    ).not.toThrow();
    await tick();
  });

  it('removes the right registration when the same function is added twice', () => {
    const stack = new BackStack();
    const fn = () => false;
    const offA = stack.add(fn);
    stack.add(fn);
    offA();
    expect(stack.size).toBe(1);
  });
});

// ------------------------------------------------------------------ storage
describe('storage mirror', () => {
  it('is a complete no-op on the web', async () => {
    const local = new MemoryStorage();
    const mirror = createStorageMirror({ loadPreferences: null, getLocal: () => local });
    mirror.mirror('k', '1');
    await mirror.hydrate(['k']);
    await mirror.hydrateAll();
    await mirror.flush();
    expect(local.map.size).toBe(0);
  });

  it('hydrate fills only keys that are missing from localStorage', async () => {
    const local = new MemoryStorage();
    const prefs = new FakePreferences();
    local.map.set('settings', '{"local":true}');
    prefs.map.set('settings', '{"mirror":true}');
    prefs.map.set('progress', '{"wins":3}');
    const mirror = createStorageMirror({ loadPreferences: async () => prefs, getLocal: () => local });
    await mirror.hydrate(['settings', 'progress', 'never-written']);
    expect(local.getItem('settings')).toBe('{"local":true}'); // localStorage wins
    expect(local.getItem('progress')).toBe('{"wins":3}'); // restored after eviction
    expect(local.getItem('never-written')).toBeNull();
    expect(prefs.map.get('settings')).toBe('{"local":true}'); // mirror caught up with the live value
  });

  it('hydrateAll restores every mirrored key', async () => {
    const local = new MemoryStorage();
    const prefs = new FakePreferences();
    prefs.map.set('a', '1');
    prefs.map.set('b', '2');
    const mirror = createStorageMirror({ loadPreferences: async () => prefs, getLocal: () => local });
    await mirror.hydrateAll();
    expect([...local.map.entries()]).toEqual([
      ['a', '1'],
      ['b', '2'],
    ]);
  });

  it('writes through in order, last write wins, and a hydrate cannot overtake a write', async () => {
    const local = new MemoryStorage();
    const prefs = new FakePreferences();
    const mirror = createStorageMirror({ loadPreferences: async () => prefs, getLocal: () => local });
    mirror.mirror('settings', 'v1');
    mirror.mirror('settings', 'v2');
    const hydrated = mirror.hydrate(['settings']);
    mirror.mirror('settings', 'v3');
    await hydrated;
    expect(local.getItem('settings')).toBe('v2'); // restored the newest value written BEFORE the hydrate
    await mirror.flush();
    expect(prefs.log).toEqual(['settings=v1', 'settings=v2', 'settings=v3']);
    expect(prefs.map.get('settings')).toBe('v3');
  });

  it('never throws: failing plugin, failing loader, unusable localStorage', async () => {
    const local = new MemoryStorage();
    const prefs = new FakePreferences();
    prefs.failing = true;
    const failingPlugin = createStorageMirror({ loadPreferences: async () => prefs, getLocal: () => local });
    expect(() => failingPlugin.mirror('k', 'v')).not.toThrow();
    await expect(failingPlugin.hydrate(['k'])).resolves.toBeUndefined();
    await expect(failingPlugin.hydrateAll()).resolves.toBeUndefined();
    // ...and it keeps working once the plugin recovers.
    prefs.failing = false;
    failingPlugin.mirror('k', 'v2');
    await failingPlugin.flush();
    expect(prefs.map.get('k')).toBe('v2');

    const failingLoader = createStorageMirror({ loadPreferences: () => Promise.reject(new Error('no plugin')), getLocal: () => local });
    failingLoader.mirror('k', 'v');
    await expect(failingLoader.hydrate(['k'])).resolves.toBeUndefined();

    const noLocal = createStorageMirror({
      loadPreferences: async () => prefs,
      getLocal: () => {
        throw new Error('SecurityError');
      },
    });
    await expect(noLocal.hydrate(['k'])).resolves.toBeUndefined();
    const quota = createStorageMirror({
      loadPreferences: async () => prefs,
      getLocal: () => ({
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      }),
    });
    await expect(quota.hydrate(['k'])).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------- safe area
describe('safe-area watcher', () => {
  it('notifies only when the probe insets actually change', () => {
    let insets = '0px 0px 0px 0px';
    let trigger: () => void = () => undefined;
    const disconnect = vi.fn();
    class FakeResizeObserver {
      constructor(cb: () => void) {
        trigger = cb;
      }
      observe() {}
      disconnect = disconnect;
    }
    const onChange = vi.fn();
    const stop = watchSafeArea({ getProbe: () => ({}) as Element, ResizeObserverCtor: FakeResizeObserver, read: () => insets, onChange });
    trigger(); // initial observation: nothing changed
    expect(onChange).not.toHaveBeenCalled();
    insets = '48px 0px 24px 0px';
    trigger();
    trigger();
    expect(onChange).toHaveBeenCalledTimes(1);
    stop();
    expect(disconnect).toHaveBeenCalled();
  });

  it('is inert without a probe or ResizeObserver', () => {
    const onChange = vi.fn();
    expect(() => watchSafeArea({ getProbe: () => null, ResizeObserverCtor: undefined, read: () => '', onChange })()).not.toThrow();
    expect(() => watchSafeArea({ getProbe: () => ({}) as Element, ResizeObserverCtor: undefined, read: () => '', onChange })()).not.toThrow();
  });
});

// ------------------------------------------------------------------ service
describe('platform service', () => {
  function fakeHost(kind: 'web' | 'android' | 'ios', over: Partial<PlatformHost> = {}) {
    const listeners = new Map<string, (data: unknown) => void>();
    const calls = { loadApp: 0, loadHaptics: 0, loadPreferences: 0, minimize: 0, watchDocument: 0, watchSafeArea: 0, impact: [] as string[] };
    const doc = { hidden: false, emit: (_hidden: boolean) => undefined as void };
    const local = new MemoryStorage();
    const prefs = new FakePreferences();
    const clock = { t: 0 };
    const app: AppPluginLike = {
      addListener: async (name, fn) => void listeners.set(name, fn),
      getState: async () => ({ isActive: true }),
      minimizeApp: async () => void calls.minimize++,
    };
    const host: PlatformHost = {
      kind,
      now: () => clock.t,
      isDocumentHidden: () => doc.hidden,
      watchDocument: (cb) => {
        calls.watchDocument++;
        doc.emit = (hidden) => {
          doc.hidden = hidden;
          cb(hidden);
        };
      },
      getNavigator: () => undefined,
      getLocalStorage: () => local,
      loadApp: async () => (calls.loadApp++, app),
      loadHaptics: async () => (
        calls.loadHaptics++,
        {
          impact: async ({ style }) => void calls.impact.push(style),
          notification: async ({ type }) => void calls.impact.push(type),
        }
      ),
      loadPreferences: async () => (calls.loadPreferences++, prefs),
      watchSafeArea: () => void calls.watchSafeArea++,
      ...over,
    };
    return { host, listeners, calls, doc, local, prefs, clock };
  }

  it('does nothing at construction time', () => {
    const f = fakeHost('android');
    const service = createPlatformService(f.host);
    expect(service.kind).toBe('android');
    expect(service.isNative).toBe(true);
    expect(f.calls).toMatchObject({ loadApp: 0, loadHaptics: 0, loadPreferences: 0, watchDocument: 0 });
  });

  it('web: init resolves without touching any native plugin; back and storage are no-ops', async () => {
    const vibrate = vi.fn(() => true);
    const f = fakeHost('web', { getNavigator: () => ({ vibrate }) });
    const service = createPlatformService(f.host);
    expect(service.isNative).toBe(false);
    await service.init();
    const handler = vi.fn(() => true);
    const off = service.onBack(handler);
    service.mirrorStorage('k', '1');
    await service.hydrateStorage(['k']);
    off();
    expect(f.calls).toMatchObject({ loadApp: 0, loadHaptics: 0, loadPreferences: 0, watchSafeArea: 0 });
    expect(handler).not.toHaveBeenCalled();
    expect(f.local.map.size).toBe(0);

    service.haptic('tap');
    expect(vibrate).toHaveBeenCalledWith([...HAPTIC_SPECS.tap.web]);
    service.setHapticsEnabled(false);
    f.clock.t = 1000;
    service.haptic('victory');
    expect(vibrate).toHaveBeenCalledTimes(2); // the tap + the cancel(0) on disable
    expect(vibrate).toHaveBeenLastCalledWith(0);
  });

  it('native: init is idempotent, wires listeners once and restores mirrored storage', async () => {
    const f = fakeHost('android');
    f.prefs.map.set('fp.settings', '{"haptics":false}');
    const service = createPlatformService(f.host);
    const first = service.init();
    expect(service.init()).toBe(first);
    await first;
    await service.init();
    expect(f.calls).toMatchObject({ loadApp: 1, loadHaptics: 1, loadPreferences: 1, watchDocument: 1, watchSafeArea: 1 });
    expect([...f.listeners.keys()].sort()).toEqual(['appStateChange', 'backButton', 'pause', 'resume']);
    expect(f.local.getItem('fp.settings')).toBe('{"haptics":false}');

    service.haptic('heavy');
    f.clock.t = 500;
    service.haptic('success');
    expect(f.calls.impact).toEqual(['HEAVY', 'SUCCESS']);

    service.mirrorStorage('fp.progress', '{"wins":1}');
    await service.hydrateStorage(['fp.progress']);
    expect(f.prefs.map.get('fp.progress')).toBe('{"wins":1}');
  });

  it('native: DOM and app events are merged into one alternating stream', async () => {
    const f = fakeHost('android');
    const service = createPlatformService(f.host);
    await service.init();
    const seen: LifecycleState[] = [];
    const off = service.onLifecycle((s) => seen.push(s));
    expect(service.lifecycle).toBe('foreground');
    f.listeners.get('pause')!(null);
    f.doc.emit(true);
    f.listeners.get('appStateChange')!({ isActive: false });
    expect(service.lifecycle).toBe('background');
    f.listeners.get('appStateChange')!({ isActive: true });
    f.doc.emit(false);
    f.listeners.get('resume')!(null);
    f.listeners.get('resume')!(null);
    expect(seen).toEqual(['background', 'foreground']);
    off();
    f.doc.emit(true);
    expect(seen).toEqual(['background', 'foreground']);
  });

  it('reports a hidden document at startup as background', () => {
    const f = fakeHost('web');
    f.doc.hidden = true;
    const service = createPlatformService(f.host);
    expect(service.lifecycle).toBe('background');
    const seen: LifecycleState[] = [];
    service.onLifecycle((s) => seen.push(s));
    f.doc.emit(false);
    expect(seen).toEqual(['foreground']);
  });

  it('native Back: newest handler first, minimize when unhandled', async () => {
    const f = fakeHost('android');
    const service = createPlatformService(f.host);
    await service.init();
    const back = f.listeners.get('backButton')!;
    back({ canGoBack: false });
    expect(f.calls.minimize).toBe(1);

    const order: string[] = [];
    service.onBack(() => (order.push('title'), false));
    const offPause = service.onBack(() => (order.push('pause-menu'), true));
    back({ canGoBack: false });
    expect(order).toEqual(['pause-menu']);
    expect(f.calls.minimize).toBe(1);
    offPause();
    back({ canGoBack: false });
    expect(order).toEqual(['pause-menu', 'title']);
    expect(f.calls.minimize).toBe(2);
  });

  it('init never rejects and never hangs, even when every native piece fails or stalls', async () => {
    const failing = fakeHost('android', {
      loadApp: () => Promise.reject(new Error('no bridge')),
      loadHaptics: () => Promise.reject(new Error('no bridge')),
      loadPreferences: () => Promise.reject(new Error('no bridge')),
      watchSafeArea: () => {
        throw new Error('no DOM');
      },
      watchDocument: () => {
        throw new Error('no DOM');
      },
    });
    const service = createPlatformService(failing.host);
    await expect(service.init()).resolves.toBeUndefined();
    expect(() => service.haptic('tap')).not.toThrow();
    expect(() => service.mirrorStorage('k', 'v')).not.toThrow();
    await expect(service.hydrateStorage(['k'])).resolves.toBeUndefined();
    expect(service.lifecycle).toBe('foreground');

    let fireTimeout: () => void = () => undefined;
    const stalled = fakeHost('ios', {
      loadApp: () => new Promise<AppPluginLike>(() => undefined),
      initTimeoutMs: 1234,
      setTimeout: (fn, ms) => {
        expect(ms).toBe(1234);
        fireTimeout = fn;
        return 0;
      },
    });
    let settled = false;
    const pending = createPlatformService(stalled.host)
      .init()
      .then(() => {
        settled = true;
      });
    await tick();
    expect(settled).toBe(false);
    fireTimeout();
    await pending;
    expect(settled).toBe(true);
  });

  it('the real singleton is importable in node and behaves as a web no-op', async () => {
    const { platform } = await import('../src/platform');
    expect(platform.kind).toBe('web');
    expect(platform.isNative).toBe(false);
    expect(platform.lifecycle).toBe('foreground');
    await expect(platform.init()).resolves.toBeUndefined();
    expect(() => platform.haptic('tap')).not.toThrow();
    expect(() => platform.setHapticsEnabled(false)).not.toThrow();
    expect(() => platform.mirrorStorage('k', 'v')).not.toThrow();
    await expect(platform.hydrateStorage(['k'])).resolves.toBeUndefined();
    platform.onBack(() => false)();
    platform.onLifecycle(() => undefined)();
  });
});

describe('native plugin loaders', () => {
  // Regression (found on a Pixel 7): a loader that resolves with the Capacitor
  // plugin Proxy itself never settles, because promise resolution calls the
  // proxy's fake `then`. Every loader must settle, with a plain object.
  const settles = <T>(p: Promise<T>): Promise<T | 'hung'> => Promise.race([p, new Promise<'hung'>((r) => setTimeout(() => r('hung'), 1500))]);

  it.each([
    ['App', loadApp, ['addListener', 'getState', 'minimizeApp']],
    ['Haptics', loadHaptics, ['impact', 'notification']],
    ['Preferences', loadPreferences, ['get', 'set', 'keys']],
  ] as const)('%s loader settles with a plain, non-thenable wrapper', async (_name, load, methods) => {
    const plugin = await settles(load() as Promise<unknown>);
    expect(plugin).not.toBe('hung');
    const obj = plugin as Record<string, unknown>;
    expect(typeof obj.then).toBe('undefined');
    expect(Object.keys(obj).sort()).toEqual([...methods].sort());
    for (const m of methods) expect(typeof obj[m]).toBe('function');
    // and it survives being passed through further promise chains
    expect(await settles(Promise.resolve(plugin).then((x) => x))).toBe(plugin);
  });
});
