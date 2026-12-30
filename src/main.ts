/**
 * Entry point. Styles and fonts load first (static imports) so the boot
 * splash is styled immediately; the host platform is initialised next —
 * inside the native app that restores saved settings/skins from durable
 * storage BEFORE the game reads localStorage — and only then is the game
 * itself loaded.
 */
import '@fontsource/metal-mania';
import '@fontsource/oswald/400.css';
import '@fontsource/oswald/600.css';
import '@fontsource/oswald/700.css';
import '@fontsource/permanent-marker';
import './styles/main.css';
import { platform } from './platform';
import { STORAGE_KEYS } from './state/Settings';

const ready = (async () => {
  try {
    await platform.init();
    await platform.hydrateStorage(STORAGE_KEYS);
  } catch {
    /* the game works without the native layer */
  }
})();

// Never let a slow or broken native bridge hold the game hostage.
const timeout = new Promise<void>((resolve) => setTimeout(resolve, 1500));
void Promise.race([ready, timeout]).then(() => import('./boot'));
