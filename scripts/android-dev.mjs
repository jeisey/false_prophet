// npm run android:dev — live reload on a USB-connected Android device.
//
//   Vite dev server (started here, or reused if this project already serves
//   port 5173)  <--  adb reverse tcp:5173  <--  the development app.
//
// The development app is the debug APK built with a dev-server URL of
// http://localhost:5173 (never a LAN IP). That URL is injected for ONE
// `cap sync` via FP_DEV_SERVER_URL and the native project is re-synced to the
// packaged configuration immediately after the install, on Ctrl+C and on
// exit. `android:build` / `android:run` re-sync and verify regardless.
//
//   FP_ANDROID_TARGET / ANDROID_SERIAL   pick a device when several are attached
//   FP_ANDROID_FORCE_BUILD=1             rebuild the development app even if it looks current
//   FP_ANDROID_LOGCAT=0                  do not stream the WebView console
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  ANDROID_DIR,
  APP_ID,
  DEBUG_APK,
  DEV_ENV,
  DEV_PORT,
  DIST_DIR,
  ROOT,
  StepError,
  activeChildren,
  adb,
  adbBin,
  adbOrThrow,
  cap,
  checkToolchain,
  gradle,
  hashFiles,
  installApk,
  killTree,
  launchApp,
  listFiles,
  log,
  packagedEnv,
  pickDevice,
  step,
  viteBin,
  viteBuildOnly,
} from './lib/android-common.mjs';

const IS_WIN = process.platform === 'win32';
const DEV_URL = `http://localhost:${DEV_PORT}`;
const PROBE_URL = `http://127.0.0.1:${DEV_PORT}`;
const STAMP_FILE = join(ANDROID_DIR, 'app', 'build', 'fp-dev-install.json');
const CAP_CLI = join(ROOT, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');

let serial = null;
let vite = null; // only set when THIS process started the dev server
let logcat = null;
let keepAlive = null;
let reverseActive = false;
let projectIsDev = false; // true while the native project holds the dev-server config
let shuttingDown = false;

// ------------------------------------------------------------- dev server

/** 'ours' | 'foreign' | 'none' */
async function probeDevServer() {
  try {
    const client = await fetch(`${PROBE_URL}/@vite/client`, { signal: AbortSignal.timeout(2000) });
    const page = await fetch(`${PROBE_URL}/`, { signal: AbortSignal.timeout(2000) });
    const html = page.ok ? await page.text() : '';
    return client.ok && html.includes('/src/main.ts') && /FALSE PROPHET/i.test(html) ? 'ours' : 'foreign';
  } catch {
    // Nothing answering HTTP there. If the port is taken by something else, Vite's --strictPort reports it.
    return 'none';
  }
}

async function ensureDevServer() {
  const state = await probeDevServer();
  if (state === 'ours') {
    log(`  reusing the Vite dev server already running on port ${DEV_PORT}`);
    return;
  }
  if (state === 'foreign') {
    throw new StepError(`Port ${DEV_PORT} is in use by something that is not this project's Vite dev server. Stop it and retry.`);
  }
  log(`  starting Vite on port ${DEV_PORT}`);
  vite = spawn(process.execPath, [viteBin(), '--port', String(DEV_PORT), '--strictPort'], {
    cwd: ROOT,
    env: packagedEnv(),
    stdio: ['ignore', 'inherit', 'inherit'],
    detached: !IS_WIN, // own process group on POSIX so the whole tree can be signalled
    windowsHide: true,
  });
  let exited = null;
  vite.on('exit', (code) => {
    exited = code ?? 1;
    if (!shuttingDown) {
      console.error(`\n[error] The Vite dev server stopped (exit code ${exited}).`);
      void shutdown(1);
    }
  });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (exited !== null) throw new StepError(`Vite could not start on port ${DEV_PORT} (exit code ${exited}). See its output above.`);
    if ((await probeDevServer()) === 'ours') return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new StepError(`Vite did not become reachable on ${PROBE_URL} within 60 s.`);
}

// ---------------------------------------------------------- development app

function nativeFingerprint() {
  const skip = (rel) =>
    /^(\.gradle|build|\.idea|\.kotlin|local\.properties|capacitor-cordova-android-plugins)(\/|$)/.test(rel) ||
    /^app\/build(\/|$)/.test(rel) ||
    /^app\/src\/main\/assets(\/|$)/.test(rel) ||
    rel === 'app/src/main/res/xml/config.xml';
  const files = listFiles(ANDROID_DIR, skip).map((rel) => [`android/${rel}`, join(ANDROID_DIR, rel)]);
  files.push(['package-lock.json', join(ROOT, 'package-lock.json')], ['capacitor.config.ts', join(ROOT, 'capacitor.config.ts')]);
  return hashFiles([...files, [`dev-url:${DEV_URL}`, join(ROOT, 'package.json')]]);
}

function installedUpdateTime() {
  const res = adb(['shell', 'dumpsys', 'package', APP_ID], { serial });
  const m = /lastUpdateTime=([^\r\n]+)/.exec(res.stdout);
  return res.code === 0 && m ? m[1].trim() : null;
}

function readStamp() {
  try {
    return JSON.parse(readFileSync(STAMP_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function devAppIsCurrent(fingerprint) {
  if (process.env.FP_ANDROID_FORCE_BUILD === '1') return false;
  const stamp = readStamp();
  if (!stamp || stamp.serial !== serial || stamp.fingerprint !== fingerprint || stamp.devUrl !== DEV_URL) return false;
  const installed = installedUpdateTime();
  return installed !== null && installed === stamp.lastUpdateTime;
}

/** Put the native project back into its packaged state (sync without the dev override). */
function restorePackagedSync() {
  if (!projectIsDev) return true;
  const res = spawnSync(process.execPath, [CAP_CLI, 'sync', 'android'], { cwd: ROOT, env: packagedEnv(), stdio: 'ignore', windowsHide: true });
  if (res.status === 0) {
    projectIsDev = false;
    return true;
  }
  console.error(
    '\n[warning] Could not restore the packaged Capacitor config in android/. It still points at the dev server;\n' +
      '          "npm run android:build" / "android:run" re-sync and verify before packaging, and "npm run android:verify" reports it.',
  );
  return false;
}

async function buildAndInstallDevApp(fingerprint) {
  checkToolchain();
  if (!existsSync(join(DIST_DIR, 'index.html'))) {
    step('dist/ is missing — building it once (cap sync needs a web directory)');
    await viteBuildOnly();
  }
  projectIsDev = true;
  try {
    step(`Syncing the native project for live reload (${DEV_ENV}=${DEV_URL})`);
    await cap(['sync', 'android'], { env: { ...process.env, [DEV_ENV]: DEV_URL } });
    step('Building the development app (gradlew assembleDebug)');
    await gradle(['assembleDebug']);
    step(`Installing the development app on ${serial}`);
    installApk(serial, DEBUG_APK);
    // Never leave a live-reload APK where android:build puts the packaged one.
    rmSync(DEBUG_APK, { force: true });
  } finally {
    step('Restoring the packaged configuration in android/');
    if (restorePackagedSync()) log('  android/ is back to the packaged (no dev server) configuration');
  }
  try {
    mkdirSync(dirname(STAMP_FILE), { recursive: true });
    writeFileSync(STAMP_FILE, JSON.stringify({ serial, fingerprint, devUrl: DEV_URL, lastUpdateTime: installedUpdateTime() }, null, 2));
  } catch {
    /* the stamp is only an optimisation */
  }
}

// ------------------------------------------------------------ adb plumbing

function addReverse() {
  adbOrThrow('adb reverse', ['reverse', `tcp:${DEV_PORT}`, `tcp:${DEV_PORT}`], { serial, timeout: 15_000 });
  reverseActive = true;
}

function startLogcat() {
  if (process.env.FP_ANDROID_LOGCAT === '0') return;
  adb(['logcat', '-c'], { serial, timeout: 10_000 });
  logcat = spawn(adbBin(), ['-s', serial, 'logcat', '-v', 'brief', 'Capacitor/Console:V', 'Capacitor:W', 'chromium:W', 'AndroidRuntime:E', '*:S'], {
    stdio: ['ignore', 'pipe', 'ignore'],
    windowsHide: true,
  });
  let pending = '';
  logcat.stdout.on('data', (chunk) => {
    pending += chunk.toString('utf8');
    const lines = pending.split(/\r?\n/);
    pending = lines.pop() ?? '';
    for (const line of lines) if (line.trim() && !line.startsWith('-----')) console.log(`[device] ${line}`);
  });
  logcat.on('error', () => undefined);
}

/** Re-create the reverse after a USB reconnect; say so once when the device vanishes. */
function watchDevice() {
  let present = true;
  keepAlive = setInterval(() => {
    if (shuttingDown) return;
    const list = adb(['reverse', '--list'], { serial, timeout: 5000 });
    if (list.code !== 0) {
      if (present) log(`[android:dev] ${serial} disconnected — waiting for it to come back (Ctrl+C to stop).`);
      present = false;
      return;
    }
    if (!present) log(`[android:dev] ${serial} is back.`);
    present = true;
    if (!list.stdout.includes(`tcp:${DEV_PORT}`)) {
      const again = adb(['reverse', `tcp:${DEV_PORT}`, `tcp:${DEV_PORT}`], { serial, timeout: 5000 });
      if (again.code === 0) log(`[android:dev] adb reverse tcp:${DEV_PORT} re-established.`);
    }
    if (logcat && logcat.exitCode !== null) startLogcat();
  }, 5000);
}

// ------------------------------------------------------------------ cleanup

function cleanupSync() {
  if (keepAlive) clearInterval(keepAlive);
  keepAlive = null;
  for (const child of [...activeChildren]) killTree(child);
  if (logcat) killTree(logcat);
  logcat = null;
  if (vite) killTree(vite);
  vite = null;
  if (reverseActive && serial) {
    spawnSync(adbBin(), ['-s', serial, 'reverse', '--remove', `tcp:${DEV_PORT}`], { stdio: 'ignore', timeout: 5000, windowsHide: true });
    reverseActive = false;
  }
  restorePackagedSync();
}

async function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  log('\n[android:dev] stopping: dev server, adb reverse, log stream…');
  cleanupSync();
  process.exit(code);
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
  try {
    process.on(signal, () => void shutdown(signal === 'SIGINT' ? 130 : 143));
  } catch {
    /* signal not supported on this platform */
  }
}
process.on('exit', () => {
  if (!shuttingDown) cleanupSync();
});

// --------------------------------------------------------------------- main

try {
  step('Selecting the Android device');
  ({ serial } = pickDevice());
  log(`  ${serial}`);

  step('Vite dev server');
  await ensureDevServer();

  step(`adb reverse tcp:${DEV_PORT} tcp:${DEV_PORT} (the phone reaches the dev server over USB)`);
  addReverse();

  const fingerprint = nativeFingerprint();
  if (devAppIsCurrent(fingerprint)) {
    step('Development app');
    log('  the installed development app is current — not rebuilding (FP_ANDROID_FORCE_BUILD=1 forces it)');
  } else {
    await buildAndInstallDevApp(fingerprint);
  }

  step('Launching the development app');
  startLogcat();
  launchApp(serial);
  watchDevice();

  log(`
Live reload is running: the app on ${serial} loads ${DEV_URL} through adb reverse (USB, no LAN IP).
  - Web edits (src/, index.html, CSS, public/) reload in the app by themselves — no APK rebuild.
  - Native changes (android/, Capacitor plugins or versions, capacitor.config.ts) need a native rebuild:
    stop this command and run "npm run android:dev" again (it detects the change and rebuilds).
  - The development app only works while this command runs; "npm run android:run" installs the packaged build.
Press Ctrl+C to stop (the dev server started here, the adb reverse and the log stream are cleaned up).`);
} catch (err) {
  if (err instanceof StepError) console.error(`\n[error] ${err.message}`);
  else console.error(err);
  shuttingDown = true;
  cleanupSync();
  process.exit(1);
}
