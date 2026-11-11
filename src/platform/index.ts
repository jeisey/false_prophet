/**
 * The platform service singleton (contract: ./types.ts).
 *
 * Importing this module does nothing but read `globalThis.Capacitor` — no DOM
 * listeners, no native calls and no Capacitor code are touched until
 * `platform.init()` (or the first `onLifecycle`) runs, so it is safe to
 * import from node unit tests. The Capacitor plugins are dynamic imports that
 * are only ever requested inside the native shell; browsers never load them.
 */
import { detectPlatform } from './detect';
import { loadApp, loadHaptics, loadPreferences } from './plugins';
import { watchSafeArea } from './safeArea';
import { createPlatformService, type PlatformHost } from './service';
import type { PlatformService } from './types';

export type { HapticCue, LifecycleState, PlatformService } from './types';

const hasDom = (): boolean => typeof document !== 'undefined' && typeof window !== 'undefined';

const host: PlatformHost = {
  kind: detectPlatform(globalThis),

  now: () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()),

  isDocumentHidden: () => hasDom() && document.visibilityState === 'hidden',

  watchDocument(cb) {
    if (!hasDom()) return;
    const sync = (): void => cb(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', sync);
    // pagehide also covers tab discards / bfcache where visibilitychange can be skipped.
    window.addEventListener('pagehide', () => cb(true));
    window.addEventListener('pageshow', sync);
  },

  getNavigator: () => (typeof navigator !== 'undefined' ? navigator : undefined),

  getLocalStorage: () => (typeof localStorage !== 'undefined' ? localStorage : null),

  // plain wrappers, never the plugin proxies themselves (see ./plugins.ts)
  loadApp,
  loadHaptics,
  loadPreferences,

  watchSafeArea() {
    if (!hasDom()) return;
    watchSafeArea({
      getProbe: () => document.getElementById('safe-probe'),
      ResizeObserverCtor: typeof ResizeObserver !== 'undefined' ? ResizeObserver : undefined,
      read: (probe) => {
        const cs = getComputedStyle(probe);
        return `${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`;
      },
      // The layout manager re-measures on window resize; safe-area changes have no event of their own.
      onChange: () => window.dispatchEvent(new Event('resize')),
    });
  },
};

export const platform: PlatformService = createPlatformService(host);
