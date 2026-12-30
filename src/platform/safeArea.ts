/**
 * Safe-area change notifier.
 *
 * Inside the Android shell Capacitor's SystemBars plugin injects
 * `--safe-area-inset-*` on <html> shortly AFTER the page becomes visible and
 * again whenever the system bars change — without any `resize` event. The
 * `#safe-probe` element turns those variables (or `env()`) into padding, so
 * watching its border box tells us exactly when the usable area changed.
 */
export interface SafeAreaWatchDeps {
  getProbe: () => Element | null;
  /** `ResizeObserver` constructor, or undefined where unsupported. */
  ResizeObserverCtor: (new (cb: () => void) => { observe(target: Element, options?: { box?: string }): void; disconnect(): void }) | undefined;
  /** Reads "top right bottom left" of the probe as one comparable string. */
  read: (probe: Element) => string;
  onChange: () => void;
}

/** Returns a stop function. Fires `onChange` only when the insets really changed. */
export function watchSafeArea(deps: SafeAreaWatchDeps): () => void {
  try {
    const probe = deps.getProbe();
    if (!probe || !deps.ResizeObserverCtor) return () => undefined;
    let last = deps.read(probe);
    const observer = new deps.ResizeObserverCtor(() => {
      try {
        const next = deps.read(probe);
        if (next === last) return;
        last = next;
        deps.onChange();
      } catch {
        /* layout probing is best effort */
      }
    });
    observer.observe(probe, { box: 'border-box' });
    return () => {
      try {
        observer.disconnect();
      } catch {
        /* already gone */
      }
    };
  } catch {
    return () => undefined;
  }
}
