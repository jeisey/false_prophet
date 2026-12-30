// npm run android:build — debug APK from PACKAGED web assets (no dev server).
// Prints the exact absolute path of the APK.
import { fileSize, formatBytes, log, main } from './lib/android-common.mjs';
import { buildPackagedApk } from './lib/packaged-build.mjs';

await main(async () => {
  const apk = await buildPackagedApk();
  log(`\nDebug APK (packaged assets, verified):\n  ${apk}\n  ${formatBytes(fileSize(apk))}`);
});
