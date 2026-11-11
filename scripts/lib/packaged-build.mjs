// The one packaged-build pipeline shared by android:build and android:run:
// web build -> packaged sync -> verify project -> Gradle -> verify APK.
import { DEBUG_APK, StepError, buildWeb, checkToolchain, gradle, step, syncPackaged } from './android-common.mjs';
import { newReport, verifyApk, verifyMergedManifest, verifyProject } from './packaged-checks.mjs';

/** Returns the absolute path of the verified debug APK. */
export async function buildPackagedApk() {
  checkToolchain();

  step('Building web assets (tsc --noEmit && vite build)');
  await buildWeb();

  step('Syncing the native project (cap sync android, dev-server override stripped)');
  await syncPackaged();

  step('Verifying the packaged project configuration');
  const project = verifyProject(newReport());
  if (project.failures) throw new StepError(`Packaged configuration check failed (${project.failures} problem(s)); not building an APK.`);

  step('Building the debug APK (gradlew assembleDebug)');
  await gradle(['assembleDebug']);

  step('Verifying the built APK');
  const built = verifyMergedManifest(newReport());
  verifyApk(DEBUG_APK, built);
  if (built.failures) throw new StepError(`APK verification failed (${built.failures} problem(s)). Do not distribute ${DEBUG_APK}.`);

  return DEBUG_APK;
}
