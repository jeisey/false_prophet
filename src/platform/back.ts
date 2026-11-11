/**
 * Hardware/gesture Back routing: handlers are consulted newest-first and the
 * first one that returns true consumes the press.
 */
export type BackHandler = () => boolean;

export class BackStack {
  private readonly handlers: BackHandler[] = [];

  add(fn: BackHandler): () => void {
    this.handlers.push(fn);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      // Remove THIS registration (the same function may be registered twice).
      const i = this.handlers.lastIndexOf(fn);
      if (i >= 0) this.handlers.splice(i, 1);
    };
  }

  get size(): number {
    return this.handlers.length;
  }

  /** True if some handler consumed the press. A throwing handler does not consume. */
  dispatch(): boolean {
    for (const fn of [...this.handlers].reverse()) {
      try {
        if (fn() === true) return true;
      } catch {
        /* treat as "not handled" and keep looking */
      }
    }
    return false;
  }
}

/** Route one Back press; when nothing consumes it, run the fallback (minimize). */
export function routeBack(stack: BackStack, fallback: () => void | Promise<unknown>): boolean {
  if (stack.dispatch()) return true;
  try {
    const pending = fallback();
    if (pending && typeof (pending as Promise<unknown>).then === 'function') {
      (pending as Promise<unknown>).then(undefined, () => undefined);
    }
  } catch {
    /* minimizing is best effort */
  }
  return false;
}
