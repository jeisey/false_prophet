// npm run android:verify — inspect the PACKAGED configuration (synced native
// project, merged manifest and, if one has been built, the debug APK).
// Read-only. Exits non-zero when anything would ship a dev-server override.
//   node scripts/android-verify.mjs [--apk <path>] [--require-apk]
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEBUG_APK, log, main, requireAndroidProject, step } from './lib/android-common.mjs';
import { newReport, verifyApk, verifyMergedManifest, verifyProject } from './lib/packaged-checks.mjs';

await main(async () => {
  requireAndroidProject();
  const args = process.argv.slice(2);
  const apkFlag = args.indexOf('--apk');
  const apk = apkFlag >= 0 && args[apkFlag + 1] ? resolve(args[apkFlag + 1]) : DEBUG_APK;
  const requireApk = args.includes('--require-apk') || apkFlag >= 0;

  const report = newReport();
  step('Synced native project (android/app/src/main/assets)');
  verifyProject(report);

  step('Merged debug manifest');
  const before = report.failures;
  verifyMergedManifest(report, { required: false });
  if (report.failures === before && !existsSync(apk)) log('  (no Gradle build output yet)');

  step(`Debug APK: ${apk}`);
  if (existsSync(apk) || requireApk) verifyApk(apk, report);
  else log('  (not built yet — run "npm run android:build"; nothing to inspect)');

  if (report.failures) {
    log(`\nandroid:verify FAILED — ${report.failures} problem(s). Run "npm run android:build" to re-sync and rebuild from packaged assets.`);
    process.exitCode = 1;
  } else {
    log('\nandroid:verify passed — the packaged configuration has no dev-server URL and no cleartext allowance.');
  }
});
