/**
 * Lazy loaders for the native Capacitor plugins.
 *
 * IMPORTANT — never resolve a promise with a Capacitor plugin object itself.
 * A plugin is a Proxy that turns EVERY property access into a native method,
 * including `then`. Promise resolution probes `value.then`, gets a function,
 * calls it as if the plugin were a thenable, the bridge answers
 * `"App.then()" is not implemented on android`, and the promise never settles
 * (found on a Pixel 7: `platform.init()` hung and Back / lifecycle / haptics /
 * the storage mirror were never wired). Each loader therefore resolves with a
 * PLAIN object that closes over the plugin and exposes only what we use.
 */
import type { NativeHapticsPlugin } from './haptics';
import type { AppPluginLike } from './service';
import type { PreferencesLike } from './storage';

export const loadApp = (): Promise<AppPluginLike> =>
  import('@capacitor/app').then(({ App }) => ({
    // `as never`: the real plugin declares one overload per event name
    addListener: (eventName, listener) => App.addListener(eventName as never, listener as never),
    getState: () => App.getState(),
    minimizeApp: () => App.minimizeApp(),
  }));

export const loadHaptics = (): Promise<NativeHapticsPlugin> =>
  import('@capacitor/haptics').then(({ Haptics, ImpactStyle, NotificationType }) => ({
    impact: ({ style }) => Haptics.impact({ style: ImpactStyle[style === 'LIGHT' ? 'Light' : style === 'MEDIUM' ? 'Medium' : 'Heavy'] }),
    notification: ({ type }) => Haptics.notification({ type: NotificationType[type === 'SUCCESS' ? 'Success' : type === 'WARNING' ? 'Warning' : 'Error'] }),
  }));

export const loadPreferences = (): Promise<PreferencesLike> =>
  import('@capacitor/preferences').then(({ Preferences }) => ({
    get: (options) => Preferences.get(options),
    set: (options) => Preferences.set(options),
    keys: () => Preferences.keys(),
  }));
