/**
 * Host detection WITHOUT importing any Capacitor package: inside the native
 * shell the bridge script defines `window.Capacitor` before page scripts run,
 * so a plain property read is enough (and is safe in node / unit tests).
 */
export type PlatformKind = 'web' | 'android' | 'ios';

interface CapacitorGlobalLike {
  getPlatform?: () => unknown;
  isNativePlatform?: () => unknown;
}

export function detectPlatform(globalLike: unknown): PlatformKind {
  try {
    const cap = (globalLike as { Capacitor?: CapacitorGlobalLike } | null | undefined)?.Capacitor;
    if (!cap || typeof cap.getPlatform !== 'function') return 'web';
    if (typeof cap.isNativePlatform === 'function' && cap.isNativePlatform() !== true) return 'web';
    const id = cap.getPlatform();
    return id === 'android' || id === 'ios' ? id : 'web';
  } catch {
    return 'web';
  }
}
