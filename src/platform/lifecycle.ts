/**
 * Pure foreground/background reducer.
 *
 * Several independent sources report on the same fact: the DOM
 * (`visibilitychange` / `pagehide` / `pageshow`) and, inside the native shell,
 * @capacitor/app's `appStateChange` and `pause` / `resume`. They arrive
 * duplicated and interleaved in no guaranteed order (the plugin's web
 * implementation even derives its events from `visibilitychange`).
 *
 * Each source owns one flag. The app is in the foreground only while NO
 * source says otherwise, and listeners are told only when that combined
 * answer changes — so they always see strict alternation.
 */
import type { LifecycleState } from './types';

export type LifecycleSignal =
  /** DOM: the document is hidden / visible. */
  | { source: 'document'; hidden: boolean }
  /** Native: appStateChange { isActive }. */
  | { source: 'app-state'; active: boolean }
  /** Native: pause (true) / resume (false). */
  | { source: 'app-pause'; paused: boolean };

export interface LifecycleFlags {
  documentHidden: boolean;
  appInactive: boolean;
  appPaused: boolean;
}

export function combineLifecycle(flags: LifecycleFlags): LifecycleState {
  return flags.documentHidden || flags.appInactive || flags.appPaused ? 'background' : 'foreground';
}

export function reduceLifecycle(flags: LifecycleFlags, signal: LifecycleSignal): LifecycleFlags {
  switch (signal.source) {
    case 'document':
      return flags.documentHidden === !!signal.hidden ? flags : { ...flags, documentHidden: !!signal.hidden };
    case 'app-state':
      return flags.appInactive === !signal.active ? flags : { ...flags, appInactive: !signal.active };
    case 'app-pause':
      return flags.appPaused === !!signal.paused ? flags : { ...flags, appPaused: !!signal.paused };
    default:
      return flags;
  }
}

export class LifecycleHub {
  private flags: LifecycleFlags;
  private current: LifecycleState;
  private readonly listeners = new Set<(state: LifecycleState) => void>();

  constructor(initial: Partial<LifecycleFlags> = {}) {
    this.flags = { documentHidden: false, appInactive: false, appPaused: false, ...initial };
    this.current = combineLifecycle(this.flags);
  }

  get state(): LifecycleState {
    return this.current;
  }

  /** Feed one raw event. Returns the new state if it changed, else null. */
  push(signal: LifecycleSignal): LifecycleState | null {
    this.flags = reduceLifecycle(this.flags, signal);
    const next = combineLifecycle(this.flags);
    if (next === this.current) return null;
    this.current = next;
    for (const fn of [...this.listeners]) {
      try {
        fn(next);
      } catch {
        /* one faulty listener must not starve the others */
      }
    }
    return next;
  }

  on(fn: (state: LifecycleState) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}
