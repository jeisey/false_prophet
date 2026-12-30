/**
 * PlatformService implementation over an injectable host, so the whole
 * behaviour (web no-ops, native wiring, idempotent init) is unit-testable in
 * node with fakes. `index.ts` binds it to the real browser / Capacitor host.
 */
import { BackStack, routeBack } from './back';
import type { PlatformKind } from './detect';
import { HapticGate } from './hapticGate';
import { createHapticEngine, nativeHapticBackend, webHapticBackend, type NativeHapticsPlugin } from './haptics';
import { LifecycleHub } from './lifecycle';
import { createStorageMirror, type LocalStorageLike, type PreferencesLike } from './storage';
import type { HapticCue, LifecycleState, PlatformService } from './types';

/** The slice of @capacitor/app the service needs. */
export interface AppPluginLike {
  // `any`: the real plugin declares one overload per event name.
  addListener(eventName: string, listener: (data: any) => void): Promise<unknown>;
  getState(): Promise<{ isActive: boolean }>;
  minimizeApp(): Promise<void>;
}

export interface PlatformHost {
  kind: PlatformKind;
  /** Monotonic milliseconds. */
  now(): number;
  isDocumentHidden(): boolean;
  /** Subscribe (once) to DOM visibility; `cb(hidden)` on every relevant event. */
  watchDocument(cb: (hidden: boolean) => void): void;
  getNavigator(): { vibrate?: (pattern: number | number[]) => boolean } | undefined;
  getLocalStorage(): LocalStorageLike | null;
  /** Native plugin loaders — only ever called inside the native shell, after init(). */
  loadApp(): Promise<AppPluginLike>;
  loadHaptics(): Promise<NativeHapticsPlugin>;
  loadPreferences(): Promise<PreferencesLike>;
  /** Native only: start telling the layout when safe-area insets change. */
  watchSafeArea?(): void;
  /** Upper bound for native startup so a stuck bridge can never hang boot. */
  initTimeoutMs?: number;
  setTimeout?(fn: () => void, ms: number): unknown;
}

const DEFAULT_INIT_TIMEOUT_MS = 2500;

export function createPlatformService(host: PlatformHost): PlatformService {
  const kind = host.kind;
  const isNative = kind !== 'web';

  const hub = new LifecycleHub();
  const backs = new BackStack();

  let hapticsPlugin: NativeHapticsPlugin | null = null;
  const engine = createHapticEngine(
    isNative ? nativeHapticBackend(() => hapticsPlugin) : webHapticBackend(() => host.getNavigator()),
    new HapticGate(() => host.now()),
  );

  let preferences: Promise<PreferencesLike> | null = null;
  const mirror = createStorageMirror({
    loadPreferences: isNative ? () => (preferences ??= host.loadPreferences()) : null,
    getLocal: () => host.getLocalStorage(),
  });

  let domWired = false;
  const wireDom = (): void => {
    if (domWired) return;
    domWired = true;
    try {
      hub.push({ source: 'document', hidden: host.isDocumentHidden() });
      host.watchDocument((hidden) => hub.push({ source: 'document', hidden }));
    } catch {
      /* no DOM (node / tests): stay in the foreground */
    }
  };

  const wireApp = async (): Promise<void> => {
    const app = await host.loadApp();
    const settle = (p: Promise<unknown>): Promise<unknown> => p.catch(() => undefined);
    await Promise.all([
      settle(app.addListener('appStateChange', (s: { isActive?: boolean } | null) => hub.push({ source: 'app-state', active: s?.isActive !== false }))),
      settle(app.addListener('pause', () => hub.push({ source: 'app-pause', paused: true }))),
      settle(app.addListener('resume', () => hub.push({ source: 'app-pause', paused: false }))),
      // Android only fires this; consuming it here also disables the default "WebView history back".
      settle(app.addListener('backButton', () => void routeBack(backs, () => app.minimizeApp()))),
    ]);
    const state = await app.getState();
    hub.push({ source: 'app-state', active: state?.isActive !== false });
  };

  const initNative = async (): Promise<void> => {
    const quiet = (p: Promise<unknown>): Promise<unknown> => p.catch(() => undefined);
    await Promise.all([
      quiet(wireApp()),
      quiet(
        host.loadHaptics().then((plugin) => {
          hapticsPlugin = plugin;
        }),
      ),
      quiet(mirror.hydrateAll()),
    ]);
    try {
      host.watchSafeArea?.();
    } catch {
      /* layout notification is best effort */
    }
  };

  const bounded = (work: Promise<void>): Promise<void> => {
    const ms = host.initTimeoutMs ?? DEFAULT_INIT_TIMEOUT_MS;
    const timer = host.setTimeout ?? ((fn: () => void, t: number) => setTimeout(fn, t));
    return new Promise<void>((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        resolve();
      };
      timer(finish, ms);
      work.then(finish, finish);
    });
  };

  let initPromise: Promise<void> | null = null;

  return {
    kind,
    isNative,
    get lifecycle(): LifecycleState {
      wireDom();
      return hub.state;
    },

    init(): Promise<void> {
      if (!initPromise) {
        wireDom();
        initPromise = isNative ? bounded(Promise.resolve().then(initNative)) : Promise.resolve();
      }
      return initPromise;
    },

    haptic(cue: HapticCue): void {
      engine.fire(cue);
    },
    setHapticsEnabled(on: boolean): void {
      engine.setEnabled(on);
    },

    onLifecycle(fn: (state: LifecycleState) => void): () => void {
      wireDom();
      return hub.on(fn);
    },

    onBack(fn: () => boolean): () => void {
      return backs.add(fn);
    },

    hydrateStorage(keys: readonly string[]): Promise<void> {
      return mirror.hydrate(keys);
    },
    mirrorStorage(key: string, json: string): void {
      mirror.mirror(key, json);
    },
  };
}
