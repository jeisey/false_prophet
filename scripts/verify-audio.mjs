#!/usr/bin/env node
/**
 * Verify every song's five soundtrack stems match the FALSE PROPHET audio contract.
 * Run after replacing stems:  npm run audio:verify
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseStemHeader } from './wavInfo.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PARTS = ['lead_guitar', 'rhythm_guitar', 'bass', 'drums', 'vocals'];
const SONGS = [
  { name: 'Level 1 NULL HYMN', prefix: 'nh', ext: 'flac', frames: 2_880_000, grid: '128 BPM / 4/4 / 32 bars = 60.000s' },
  { name: 'Level 1 BREAKDOWN', prefix: 'fp', ext: 'wav', frames: 1_440_000, grid: '128 BPM / 4/4 / 16 bars = 30.000s' },
  { name: 'Level 2 BURY ME IN NEON', prefix: 'bmn', ext: 'flac', frames: 2_880_000, grid: '144 BPM / 4/4 / 36 bars = 60.000s' },
  { name: "Level 2 DEAD MAN'S HAND", prefix: 'dmh', ext: 'wav', frames: 1_920_000, grid: '144 BPM / 4/4 / 24 bars = 40.000s' },
];
const files = SONGS.flatMap((song) => PARTS.map((part) => ({ f: `${song.prefix}_${part}_loop.${song.ext}`, format: song.ext === 'flac' ? 'flac' : 1, frames: song.frames })));
const WANT = { channels: 2, sampleRate: 48000, bitsPerSample: 16 };
let ok = true;
for (const { f, format, frames } of files) {
  const p = resolve(root, 'public/audio/music', f);
  if (!existsSync(p)) {
    console.log(`MISSING  ${f}`);
    ok = false;
    continue;
  }
  let info;
  try {
    info = parseStemHeader(readFileSync(p));
  } catch (e) {
    console.log(`BAD      ${f}: ${e.message}`);
    ok = false;
    continue;
  }
  const problems = [];
  if (info.format !== format) problems.push(`format ${info.format} (want ${format === 1 ? '1 = PCM' : format})`);
  if (info.channels !== WANT.channels) problems.push(`${info.channels} channels (want 2)`);
  if (info.sampleRate !== WANT.sampleRate) problems.push(`${info.sampleRate} Hz (want 48000)`);
  if (info.bitsPerSample !== WANT.bitsPerSample) problems.push(`${info.bitsPerSample}-bit (want 16)`);
  if (info.frames !== frames) problems.push(`${info.frames} frames = ${info.duration.toFixed(6)}s (want ${frames} = ${(frames / WANT.sampleRate).toFixed(6)}s)`);
  console.log(`${problems.length ? 'BAD ' : 'OK  '}     ${f.padEnd(28)} ${info.channels}ch ${info.bitsPerSample}-bit ${info.sampleRate}Hz ${info.frames} frames ${info.duration.toFixed(6)}s`);
  for (const p2 of problems) console.log(`           - ${p2}`);
  if (problems.length) ok = false;
}
if (!ok) {
  console.log('\nStems do not match the contract. See AUDIO_REPLACEMENT.md.');
  process.exit(1);
}
console.log('');
for (const song of SONGS) console.log(`${song.name}: all five stems match ${song.grid}, 48 kHz, 16-bit, stereo.`);
