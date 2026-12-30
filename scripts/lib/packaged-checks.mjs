// Packaged-build guarantee: inspects what will actually ship (the synced
// native project and the built APK), not the source config. A live-reload
// session that was killed half-way must be caught here.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ANDROID_DIR, DIST_DIR, PACKAGED_CONFIG, PUBLIC_DIR, ROOT, bad, listFiles, ok, openZip } from './android-common.mjs';
import { isStemFile } from '../wavInfo.mjs';

const rel = (p) => relative(ROOT, p).split('\\').join('/');

/** Reasons a Capacitor config JSON is NOT a packaged config (pure). */
export function configProblems(config) {
  const problems = [];
  if (!config || typeof config !== 'object') return ['is not a JSON object'];
  const server = config.server;
  if (server && typeof server === 'object') {
    if (server.url !== undefined) problems.push(`server.url is set (${JSON.stringify(server.url)}) — a dev-server override`);
    if (server.cleartext) problems.push('server.cleartext is enabled');
  }
  for (const scope of [config, config.android ?? {}]) {
    if (scope.allowMixedContent) problems.push('allowMixedContent is enabled');
  }
  if (config.webDir !== undefined && config.webDir !== 'dist') problems.push(`webDir is ${JSON.stringify(config.webDir)}, expected "dist"`);
  return problems;
}

/** Entry scripts / styles referenced by an index.html (pure). */
export function referencedAssets(html) {
  const out = new Set();
  for (const m of html.matchAll(/(?:src|href)\s*=\s*"(?:\.\/)?(assets\/[^"?#]+)"/g)) out.add(m[1]);
  return [...out];
}

/** Does manifest XML text allow cleartext traffic? (pure) */
export function manifestProblems(xml) {
  const problems = [];
  if (/usesCleartextTraffic\s*=\s*"true"/.test(xml)) problems.push('android:usesCleartextTraffic="true"');
  if (/networkSecurityConfig\s*=/.test(xml)) problems.push('a networkSecurityConfig is declared (none is expected; it could permit cleartext)');
  return problems;
}

class Report {
  failures = 0;
  pass(msg) {
    ok(msg);
  }
  fail(msg) {
    this.failures++;
    bad(msg);
  }
  check(cond, passMsg, failMsg) {
    if (cond) this.pass(passMsg);
    else this.fail(failMsg);
    return !!cond;
  }
}

function checkConfigText(report, label, text) {
  let config;
  try {
    config = JSON.parse(text);
  } catch (err) {
    report.fail(`${label}: not valid JSON (${err.message})`);
    return;
  }
  const problems = configProblems(config);
  if (problems.length) for (const p of problems) report.fail(`${label}: ${p}`);
  else report.pass(`${label}: no server.url, no cleartext, no mixed content`);
}

function expectedWebFiles() {
  return listFiles(DIST_DIR);
}

/** Checks on the synced native project (android/app/src/main/assets + manifests). */
export function verifyProject(report = new Report()) {
  if (!existsSync(PACKAGED_CONFIG)) {
    report.fail(`${rel(PACKAGED_CONFIG)} is missing — run "npx cap sync android" (android:build does it)`);
    return report;
  }
  checkConfigText(report, rel(PACKAGED_CONFIG), readFileSync(PACKAGED_CONFIG, 'utf8'));

  const indexFile = join(PUBLIC_DIR, 'index.html');
  if (!report.check(existsSync(indexFile), `${rel(indexFile)} present`, `${rel(indexFile)} is missing`)) return report;
  const html = readFileSync(indexFile, 'utf8');
  const refs = referencedAssets(html);
  const js = refs.filter((r) => r.endsWith('.js'));
  const css = refs.filter((r) => r.endsWith('.css'));
  report.check(js.length > 0 && css.length > 0, `index.html references ${js.length} hashed JS and ${css.length} hashed CSS file(s)`, 'index.html does not reference hashed JS and CSS bundles (is it a real Vite build?)');
  const missingRefs = refs.filter((r) => !existsSync(join(PUBLIC_DIR, r)));
  report.check(missingRefs.length === 0, 'every bundle referenced by index.html is packaged', `referenced bundles missing from assets/public: ${missingRefs.join(', ')}`);
  report.check(!/\/@vite\/client|src="\/src\/main\.ts"/.test(html), 'index.html is the built page (no dev-server entry points)', 'index.html is the DEV page (references /src/main.ts or /@vite/client)');

  const musicDir = join(PUBLIC_DIR, 'audio', 'music');
  const stems = existsSync(musicDir) ? readdirSync(musicDir).filter(isStemFile) : [];
  const sourceStems = existsSync(join(ROOT, 'public', 'audio', 'music')) ? readdirSync(join(ROOT, 'public', 'audio', 'music')).filter(isStemFile) : [];
  const missingStems = sourceStems.filter((f) => !stems.includes(f));
  report.check(stems.length > 0 && missingStems.length === 0, `audio/music: ${stems.length} stem(s) packaged`, `audio/music stems missing from assets/public: ${missingStems.join(', ') || '(none packaged)'}`);

  if (existsSync(join(DIST_DIR, 'index.html'))) {
    const stale = expectedWebFiles().filter((f) => {
      const packaged = join(PUBLIC_DIR, f);
      return !existsSync(packaged) || statSync(packaged).size !== statSync(join(DIST_DIR, f)).size;
    });
    report.check(stale.length === 0, 'assets/public matches dist/ (sync is current)', `assets/public is out of date with dist/ (${stale.length} file(s), e.g. ${stale.slice(0, 3).join(', ')}) — re-sync`);
  }

  for (const manifest of [
    join(ANDROID_DIR, 'app', 'src', 'main', 'AndroidManifest.xml'),
    join(ANDROID_DIR, 'capacitor-cordova-android-plugins', 'src', 'main', 'AndroidManifest.xml'),
  ]) {
    if (!existsSync(manifest)) continue;
    const problems = manifestProblems(readFileSync(manifest, 'utf8'));
    report.check(problems.length === 0, `${rel(manifest)}: no cleartext allowance`, `${rel(manifest)}: ${problems.join('; ')}`);
  }
  return report;
}

function mergedManifestFile() {
  const base = join(ANDROID_DIR, 'app', 'build', 'intermediates');
  const candidates = [
    join(base, 'packaged_manifests', 'debug', 'processDebugManifestForPackage', 'AndroidManifest.xml'),
    join(base, 'merged_manifests', 'debug', 'processDebugManifest', 'AndroidManifest.xml'),
    join(base, 'merged_manifest', 'debug', 'processDebugMainManifest', 'AndroidManifest.xml'),
  ];
  return candidates.find((f) => existsSync(f)) ?? null;
}

/** Merged (post-Gradle) manifest of the debug variant. */
export function verifyMergedManifest(report = new Report(), { required = true } = {}) {
  const file = mergedManifestFile();
  if (!file) {
    if (required) report.fail('merged debug manifest not found under android/app/build/intermediates');
    return report;
  }
  const problems = manifestProblems(readFileSync(file, 'utf8'));
  report.check(problems.length === 0, `merged manifest (${rel(file)}): usesCleartextTraffic not enabled`, `merged manifest (${rel(file)}): ${problems.join('; ')}`);
  return report;
}

function findAapt2() {
  const exe = process.platform === 'win32' ? 'aapt2.exe' : 'aapt2';
  for (const home of [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT]) {
    if (!home) continue;
    const dir = join(home, 'build-tools');
    if (!existsSync(dir)) continue;
    const versions = readdirSync(dir).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const v of versions) if (existsSync(join(dir, v, exe))) return join(dir, v, exe);
  }
  return null;
}

/** Cleartext check on the BINARY manifest inside the APK. */
function apkManifestProblems(apkPath, manifestBytes) {
  const mentions = (word) => manifestBytes.includes(Buffer.from(word, 'utf16le')) || manifestBytes.includes(Buffer.from(word, 'utf8'));
  const cleartext = mentions('usesCleartextTraffic');
  const nsc = mentions('networkSecurityConfig');
  if (!cleartext && !nsc) return { problems: [], how: 'attribute absent from the binary manifest' };
  const problems = [];
  if (nsc) problems.push('a networkSecurityConfig is declared');
  if (cleartext) {
    const aapt2 = findAapt2();
    const dump = aapt2 ? spawnSync(aapt2, ['dump', 'xmltree', '--file', 'AndroidManifest.xml', apkPath], { encoding: 'utf8', windowsHide: true }) : null;
    if (dump && dump.status === 0) {
      // e.g.  A: http://schemas.android.com/apk/res/android:usesCleartextTraffic(0x010104ec)=true
      const line = dump.stdout.split(/\r?\n/).find((l) => l.includes('usesCleartextTraffic')) ?? '';
      if (!/=\s*(false|0x0\b|\(type 0x12\)0x0)/i.test(line)) problems.push(`usesCleartextTraffic is enabled (${line.trim() || 'value unreadable'})`);
    } else {
      problems.push('usesCleartextTraffic is present in the manifest (aapt2 unavailable to read its value; treating as enabled)');
    }
  }
  return { problems, how: 'read with aapt2' };
}

/** Checks INSIDE the built APK. */
export function verifyApk(apkPath, report = new Report()) {
  if (!existsSync(apkPath)) {
    report.fail(`APK not found: ${apkPath}`);
    return report;
  }
  const zip = openZip(apkPath);
  const label = 'APK';
  const configBytes = zip.read('assets/capacitor.config.json');
  if (!configBytes) report.fail(`${label}: assets/capacitor.config.json is missing`);
  else checkConfigText(report, `${label} assets/capacitor.config.json`, configBytes.toString('utf8'));

  const indexBytes = zip.read('assets/public/index.html');
  if (!indexBytes) {
    report.fail(`${label}: assets/public/index.html is missing`);
  } else {
    const html = indexBytes.toString('utf8');
    const refs = referencedAssets(html);
    const missing = refs.filter((r) => !zip.has(`assets/public/${r}`));
    report.check(refs.length > 0 && missing.length === 0, `${label}: index.html + ${refs.length} referenced hashed bundle(s) present`, `${label}: bundles referenced by index.html are missing: ${missing.join(', ') || '(index.html references none)'}`);
    const distIndex = join(DIST_DIR, 'index.html');
    if (existsSync(distIndex)) {
      report.check(readFileSync(distIndex).equals(indexBytes), `${label}: index.html is byte-identical to dist/index.html`, `${label}: index.html differs from dist/index.html (APK built from stale assets)`);
    }
  }
  const stems = zip.names().filter((n) => /^assets\/public\/audio\/music\/[^/]+$/.test(n) && isStemFile(n));
  const sourceDir = join(ROOT, 'public', 'audio', 'music');
  const expected = existsSync(sourceDir) ? readdirSync(sourceDir).filter(isStemFile) : [];
  const wrong = expected.filter((f) => zip.size(`assets/public/audio/music/${f}`) !== statSync(join(sourceDir, f)).size);
  report.check(stems.length > 0 && wrong.length === 0, `${label}: ${stems.length} audio/music stem(s) present with the right size`, `${label}: audio stems missing or truncated: ${wrong.join(', ') || '(none packaged)'}`);

  const manifestBytes = zip.read('AndroidManifest.xml');
  if (!manifestBytes) report.fail(`${label}: AndroidManifest.xml is missing`);
  else {
    const { problems, how } = apkManifestProblems(apkPath, manifestBytes);
    report.check(problems.length === 0, `${label}: manifest does not allow cleartext traffic (${how})`, `${label} manifest: ${problems.join('; ')}`);
  }
  return report;
}

export function newReport() {
  return new Report();
}
