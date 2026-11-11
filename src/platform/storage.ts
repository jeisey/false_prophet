/**
 * Durable mirror of selected localStorage keys in native key-value storage
 * (@capacitor/preferences → SharedPreferences / UserDefaults). WebView
 * localStorage is the working copy; the mirror only ever REFILLS keys that
 * have gone missing there. Nothing in here throws or rejects.
 */
export interface LocalStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The slice of @capacitor/preferences the mirror needs. */
export interface PreferencesLike {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  keys(): Promise<{ keys: string[] }>;
}

export interface StorageMirror {
  /** Copy mirrored values into localStorage for the given keys that are missing there. */
  hydrate(keys: readonly string[]): Promise<void>;
  /** Same, for every key present in the mirror. */
  hydrateAll(): Promise<void>;
  /** Write-through (fire-and-forget, ordered). */
  mirror(key: string, json: string): void;
  /** Resolves when everything issued so far has settled (tests / shutdown). */
  flush(): Promise<void>;
}

export interface StorageMirrorDeps {
  /** Null on the web: every method becomes a no-op. */
  loadPreferences: (() => Promise<PreferencesLike>) | null;
  getLocal: () => LocalStorageLike | null;
}

export function createStorageMirror(deps: StorageMirrorDeps): StorageMirror {
  let chain: Promise<void> = Promise.resolve();

  const local = (): LocalStorageLike | null => {
    try {
      return deps.getLocal();
    } catch {
      return null;
    }
  };

  /** Every mirror operation runs on ONE ordered chain, so a hydrate can never overwrite a newer write. */
  const enqueue = (task: (store: PreferencesLike) => Promise<void>): Promise<void> => {
    const load = deps.loadPreferences;
    if (!load) return Promise.resolve();
    chain = chain
      .then(async () => {
        const store = await load();
        await task(store);
      })
      .catch(() => undefined);
    return chain;
  };

  const hydrateKeys = async (store: PreferencesLike, keys: readonly string[]): Promise<void> => {
    const ls = local();
    if (!ls) return;
    for (const key of keys) {
      try {
        const mirrored = (await store.get({ key })).value;
        const existing = ls.getItem(key);
        if (existing !== null) {
          // localStorage wins; seed the mirror so a later eviction is recoverable.
          if (mirrored !== existing) await store.set({ key, value: existing });
        } else if (typeof mirrored === 'string') {
          ls.setItem(key, mirrored);
        }
      } catch {
        /* skip this key */
      }
    }
  };

  return {
    hydrate(keys) {
      const wanted = [...keys];
      return enqueue((store) => hydrateKeys(store, wanted));
    },
    hydrateAll() {
      return enqueue(async (store) => {
        const { keys } = await store.keys();
        await hydrateKeys(store, keys);
      });
    },
    mirror(key, json) {
      void enqueue((store) => store.set({ key, value: json }));
    },
    flush() {
      return chain;
    },
  };
}
