import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor shell configuration (Android implemented; iOS uses the same file).
 *
 * PACKAGED builds load the Vite output in `dist/` from the app-local
 * `https://localhost` origin — there is no `server` block at all.
 *
 * DEVELOPMENT live reload is opt-in per command: `npm run android:dev` sets
 * `FP_DEV_SERVER_URL` (always `http://localhost:<port>`, reached from the
 * phone through `adb reverse`, never a LAN IP) for the one `cap sync` that
 * precedes the dev install, then immediately re-syncs without it.
 * `android:build` / `android:run` strip the variable, re-sync and verify the
 * packaged config, so a dev URL can never ship in a packaged build.
 */
const devServerUrl = (process.env.FP_DEV_SERVER_URL ?? '').trim();

const config: CapacitorConfig = {
  appId: 'com.jeisey.falseprophet',
  appName: 'False Prophet',
  webDir: 'dist',
  // Matches --bg in src/styles/main.css: no white flash before first paint.
  backgroundColor: '#07060a',
  android: {
    backgroundColor: '#07060a',
  },
  ios: {
    backgroundColor: '#07060a',
    contentInset: 'never',
  },
  plugins: {
    SystemBars: {
      // Edge-to-edge dark canvas: light icons on transparent bars. Insets are
      // delivered to CSS as --safe-area-inset-* (and env() on WebView >= 140).
      insetsHandling: 'css',
      style: 'DARK',
      hidden: false,
      // index.html declares viewport-fit=cover; the hint avoids a layout shift.
      initialViewportFitValueHint: 'cover',
    },
  },
};

if (devServerUrl) {
  config.server = { url: devServerUrl, cleartext: devServerUrl.startsWith('http://') };
}

export default config;
