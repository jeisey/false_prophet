// npm run android:run — build packaged assets, sync, build + install + launch
// the debug app on the connected device. No dev server involved.
import { APP_ID, DEV_PORT, adb, fileSize, formatBytes, installApk, launchApp, log, main, pickDevice, step } from './lib/android-common.mjs';
import { buildPackagedApk } from './lib/packaged-build.mjs';

await main(async () => {
  step('Selecting the Android device');
  const device = pickDevice();
  log(`  ${device.serial}${device.model ? ` (${device.model})` : ''}`);

  const apk = await buildPackagedApk();

  step(`Installing on ${device.serial}`);
  installApk(device.serial, apk);
  // A leftover reverse from a live-reload session is harmless, but drop it anyway.
  adb(['reverse', '--remove', `tcp:${DEV_PORT}`], { serial: device.serial });

  step('Launching');
  launchApp(device.serial);

  log(`\n${APP_ID} is running on ${device.serial} from packaged assets (https://localhost inside the app).`);
  log(`APK: ${apk}\n     ${formatBytes(fileSize(apk))}`);
});
