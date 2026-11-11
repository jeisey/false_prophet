// Shared helpers for the android:* / ios:* npm scripts. Node built-ins only;
// works from PowerShell, cmd, Git Bash and POSIX shells alike.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ANDROID_DIR = join(ROOT, 'android');
export const DIST_DIR = join(ROOT, 'dist');
export const ASSETS_DIR = join(ANDROID_DIR, 'app', 'src', 'main', 'assets');
export const PUBLIC_DIR = join(ASSETS_DIR, 'public');
export const PACKAGED_CONFIG = join(ASSETS_DIR, 'capacitor.config.json');
export const DEBUG_APK = join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
export const APP_ID = 'com.jeisey.falseprophet';
export const MAIN_ACTIVITY = `${APP_ID}/.MainActivity`;
export const DEV_PORT = 5173;
/** The ONLY switch that makes capacitor.config.ts emit a dev-server block. */
export const DEV_ENV = 'FP_DEV_SERVER_URL';

const IS_WIN = process.platform === 'win32';

export class StepError extends Error {}

export const log = (msg = '') => console.log(msg);
export const step = (msg) => console.log(`\n▸ ${msg}`);
export const ok = (msg) => console.log(`  ok   ${msg}`);
export const bad = (msg) => console.log(`  FAIL ${msg}`);

/** Top-level wrapper: readable failures, non-zero exit code. */
export async function main(fn) {
  try {
    await fn();
  } catch (err) {
    if (err instanceof StepError) console.error(`\n[error] ${err.message}`);
    else console.error(err);
    process.exitCode = 1;
  }
}

/** A copy of the environment that can never carry a dev-server override. */
export function packagedEnv() {
  const env = { ...process.env };
  delete env[DEV_ENV];
  return env;
}

// ---------------------------------------------------------------- processes

/** Foreground children started by run(), so a shutdown handler can stop them. */
export const activeChildren = new Set();

/** Run a command with inherited stdio; resolves with the exit code. */
export function run(cmd, args, { cwd = ROOT, env = process.env } = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { cwd, env, stdio: 'inherit', windowsHide: true });
    activeChildren.add(child);
    child.on('error', (err) => {
      activeChildren.delete(child);
      reject(err);
    });
    child.on('close', (code, signal) => {
      activeChildren.delete(child);
      resolvePromise(code ?? (signal ? 1 : 0));
    });
  });
}

async function mustRun(label, cmd, args, opts) {
  const code = await run(cmd, args, opts);
  if (code !== 0) throw new StepError(`${label} failed (exit code ${code}). See the output above.`);
}

const nodeBin = (...parts) => join(ROOT, 'node_modules', ...parts);

function requireInstalled(file) {
  if (!existsSync(file)) throw new StepError(`Missing ${relative(ROOT, file)} — run "npm install" first.`);
  return file;
}

/** `cap <args>` through the locally installed CLI (no npx / .cmd shims). */
export function cap(args, { env = process.env } = {}) {
  return mustRun(`cap ${args.join(' ')}`, process.execPath, [requireInstalled(nodeBin('@capacitor', 'cli', 'bin', 'capacitor')), ...args], { env });
}

/** Same as `npm run build` (tsc --noEmit && vite build). FP_SKIP_TYPECHECK=1 skips tsc. */
export async function buildWeb() {
  if (process.env.FP_SKIP_TYPECHECK === '1') {
    log('  (FP_SKIP_TYPECHECK=1: skipping tsc --noEmit)');
  } else {
    await mustRun('TypeScript check (tsc --noEmit)', process.execPath, [requireInstalled(nodeBin('typescript', 'bin', 'tsc')), '--noEmit']);
  }
  await mustRun('vite build', process.execPath, [requireInstalled(nodeBin('vite', 'bin', 'vite.js')), 'build']);
}

export function viteBuildOnly() {
  return mustRun('vite build', process.execPath, [requireInstalled(nodeBin('vite', 'bin', 'vite.js')), 'build']);
}

export function viteBin() {
  return requireInstalled(nodeBin('vite', 'bin', 'vite.js'));
}

/** Always a PACKAGED sync: the dev override is stripped from the environment. */
export async function syncPackaged() {
  if (!existsSync(join(DIST_DIR, 'index.html'))) throw new StepError('dist/index.html is missing — the web build did not produce output.');
  await cap(['sync', 'android'], { env: packagedEnv() });
}

export function requireAndroidProject() {
  if (!existsSync(join(ANDROID_DIR, 'gradlew')) || !existsSync(join(ANDROID_DIR, 'app', 'build.gradle'))) {
    throw new StepError('android/ project not found. It is committed with the repo; restore it (or run "npx cap add android").');
  }
}

export function checkToolchain() {
  requireAndroidProject();
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk && !existsSync(join(ANDROID_DIR, 'local.properties'))) {
    throw new StepError('Android SDK not found: set ANDROID_HOME (or create android/local.properties with sdk.dir=...).');
  }
  if (!process.env.JAVA_HOME) log('  note: JAVA_HOME is not set; Gradle will use the "java" on PATH (JDK 21 is required).');
}

/** Gradle wrapper. Extra flags: FP_GRADLE_ARGS="--stacktrace --info". */
export async function gradle(tasks) {
  checkToolchain();
  const extra = (process.env.FP_GRADLE_ARGS ?? '').split(/\s+/).filter(Boolean);
  const args = [...tasks, '--console=plain', ...extra];
  const code = IS_WIN
    ? // Explicit relative path: cmd may be configured not to search the current directory.
      await run('cmd.exe', ['/d', '/c', '.\\gradlew.bat', ...args], { cwd: ANDROID_DIR, env: packagedEnv() })
    : await run('sh', ['gradlew', ...args], { cwd: ANDROID_DIR, env: packagedEnv() });
  if (code !== 0) {
    throw new StepError(
      `Gradle ${tasks.join(' ')} failed (exit code ${code}). The first "error:" / "FAILED" line above names the cause; ` +
        'rerun with FP_GRADLE_ARGS=--stacktrace for details.',
    );
  }
}

/** Kill a child and everything it started. */
export function killTree(child) {
  if (!child || child.exitCode !== null || child.pid === undefined) return;
  try {
    if (IS_WIN) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    else {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        child.kill('SIGTERM');
      }
    }
  } catch {
    /* already gone */
  }
}

// ---------------------------------------------------------------------- adb

let adbPath;
export function adbBin() {
  if (adbPath) return adbPath;
  const exe = IS_WIN ? 'adb.exe' : 'adb';
  const candidates = [];
  for (const home of [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT]) if (home) candidates.push(join(home, 'platform-tools', exe));
  candidates.push(exe); // PATH
  for (const candidate of candidates) {
    if (candidate !== exe && !existsSync(candidate)) continue;
    const probe = spawnSync(candidate, ['version'], { encoding: 'utf8', windowsHide: true });
    if (!probe.error && probe.status === 0) return (adbPath = candidate);
  }
  throw new StepError('adb not found: install Android platform-tools and put them on PATH (or set ANDROID_HOME).');
}

/** Run adb and capture output. */
export function adb(args, { serial, timeout = 60_000 } = {}) {
  const full = serial ? ['-s', serial, ...args] : args;
  const res = spawnSync(adbBin(), full, { encoding: 'utf8', timeout, windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  return { code: res.status ?? 1, stdout: res.stdout ?? '', stderr: res.stderr ?? '', error: res.error };
}

export function adbOrThrow(label, args, opts) {
  const res = adb(args, opts);
  if (res.code !== 0) throw new StepError(`${label} failed: ${(res.stderr || res.stdout || String(res.error ?? '')).trim()}`);
  return res.stdout;
}

/** Pure parser for `adb devices -l` (exported for reuse). */
export function parseAdbDevices(text) {
  const devices = [];
  for (const line of text.split(/\r?\n/)) {
    const m = /^(\S+)\s+(device|unauthorized|offline|no permissions|authorizing|recovery|sideload|bootloader|host)\b(.*)$/.exec(line.trim());
    if (!m) continue;
    const info = {};
    for (const part of m[3].trim().split(/\s+/)) {
      const i = part.indexOf(':');
      if (i > 0) info[part.slice(0, i)] = part.slice(i + 1);
    }
    devices.push({ serial: m[1], state: m[2], model: info.model ?? '', product: info.product ?? '' });
  }
  return devices;
}

const describeDevice = (d) => `  ${d.serial}  [${d.state}]${d.model ? `  ${d.model}` : ''}`;

/**
 * Pure device choice. `wanted` is an explicit serial (FP_ANDROID_TARGET or
 * ANDROID_SERIAL). Returns { device } or { error }.
 */
export function chooseDevice(devices, wanted) {
  const listing = devices.length ? `\nadb devices:\n${devices.map(describeDevice).join('\n')}` : '\nadb devices: (none)';
  if (wanted) {
    const hit = devices.find((d) => d.serial === wanted);
    if (!hit) return { error: `Requested Android target "${wanted}" is not connected.${listing}` };
    if (hit.state !== 'device') return { error: `Android target "${wanted}" is ${hit.state} — unlock the phone and accept the USB-debugging prompt.${listing}` };
    return { device: hit };
  }
  const ready = devices.filter((d) => d.state === 'device');
  if (ready.length === 1) return { device: ready[0] };
  if (ready.length === 0) {
    const hint = devices.some((d) => d.state === 'unauthorized')
      ? 'A device is connected but NOT authorised — unlock it and accept the "Allow USB debugging" prompt.'
      : 'No authorised Android device found — connect the phone by USB with USB debugging enabled.';
    return { error: `${hint}${listing}` };
  }
  return { error: `Several Android devices are connected; choose one with FP_ANDROID_TARGET=<serial> (or ANDROID_SERIAL).${listing}` };
}

export function pickDevice() {
  const wanted = (process.env.FP_ANDROID_TARGET || process.env.ANDROID_SERIAL || '').trim();
  const out = adbOrThrow('adb devices', ['devices', '-l'], { timeout: 30_000 });
  const { device, error } = chooseDevice(parseAdbDevices(out), wanted);
  if (error) throw new StepError(error);
  return device;
}

export function installApk(serial, apkPath) {
  const res = adb(['install', '-r', apkPath], { serial, timeout: 300_000 });
  const text = `${res.stdout}\n${res.stderr}`;
  if (res.code !== 0 || !/Success/.test(text)) {
    let hint = '';
    if (/INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match/i.test(text)) {
      hint = `\nA build signed with a different debug key is installed. Remove it once with: adb -s ${serial} uninstall ${APP_ID}`;
    }
    throw new StepError(`adb install failed:\n${text.trim()}${hint}`);
  }
}

export function launchApp(serial) {
  adb(['shell', 'am', 'force-stop', APP_ID], { serial });
  adbOrThrow('Launching the app', ['shell', 'am', 'start', '-n', MAIN_ACTIVITY, '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER'], {
    serial,
  });
}

// -------------------------------------------------------------------- files

export function listFiles(dir, skip = () => false, base = dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    const rel = relative(base, abs).split(sep).join('/');
    if (skip(rel, entry)) continue;
    if (entry.isDirectory()) out.push(...listFiles(abs, skip, base));
    else if (entry.isFile()) out.push(rel);
  }
  return out.sort();
}

export function hashFiles(pairs) {
  const hash = createHash('sha256');
  for (const [name, file] of pairs) {
    hash.update(name);
    hash.update('\0');
    hash.update(existsSync(file) ? readFileSync(file) : 'missing');
    hash.update('\0');
  }
  return hash.digest('hex');
}

export const formatBytes = (n) => `${n.toLocaleString('en-US')} bytes (${(n / (1024 * 1024)).toFixed(2)} MiB)`;

export const fileSize = (file) => statSync(file).size;

// ---------------------------------------------------------------------- zip

/** Minimal ZIP (APK) reader: central directory + stored/deflate entries. */
export function openZip(file) {
  const buf = readFileSync(file);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new StepError(`${file} is not a readable ZIP/APK (no end-of-central-directory record).`);
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new StepError(`${file}: corrupt ZIP central directory.`);
    const method = buf.readUInt16LE(p + 10);
    const compressedSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    entries.set(name, { method, compressedSize, size, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return {
    names: () => [...entries.keys()],
    has: (name) => entries.has(name),
    size: (name) => entries.get(name)?.size ?? -1,
    read(name) {
      const e = entries.get(name);
      if (!e) return null;
      const lo = e.localOffset;
      if (buf.readUInt32LE(lo) !== 0x04034b50) throw new StepError(`${file}: corrupt ZIP local header for ${name}.`);
      const start = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28);
      const raw = buf.subarray(start, start + e.compressedSize);
      if (e.method === 0) return Buffer.from(raw);
      if (e.method === 8) return inflateRawSync(raw);
      throw new StepError(`${file}: unsupported ZIP compression method ${e.method} for ${name}.`);
    },
  };
}
