import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { STEM_FILES, STEM_IDS, STEM_SAMPLE_RATE, STEM_SAMPLES_PER_CHANNEL } from '../src/config/audioConfig';
import { isStemFile, parseFlacHeader, parseStemHeader, parseWavHeader } from '../scripts/wavInfo.mjs';

describe('placeholder stems', () => {
  for (const id of STEM_IDS) {
    it(`${STEM_FILES[id].file} is 48kHz 16-bit stereo PCM, exactly 30.000s`, () => {
      const buf = readFileSync(resolve(__dirname, '..', 'public', STEM_FILES[id].file));
      const info = parseWavHeader(buf);
      expect(info.format).toBe(1); // PCM
      expect(info.channels).toBe(2);
      expect(info.sampleRate).toBe(STEM_SAMPLE_RATE);
      expect(info.bitsPerSample).toBe(16);
      expect(info.frames).toBe(STEM_SAMPLES_PER_CHANNEL);
      expect(info.duration).toBe(30);
    });
  }

  it('stems are not silent and downbeat energy starts at sample 0 (drums)', () => {
    const buf = readFileSync(resolve(__dirname, '..', 'public', STEM_FILES.drums.file));
    const info = parseWavHeader(buf);
    let peak = 0;
    for (let i = 0; i < 2000; i++) peak = Math.max(peak, Math.abs(buf.readInt16LE(info.dataOffset + i * 4)));
    expect(peak).toBeGreaterThan(3000);
  });
});

describe('stem header parsing', () => {
  /** A FLAC file up to and including STREAMINFO. */
  const flac = (rate: number, channels: number, bits: number, frames: number) => {
    const b = Buffer.alloc(42);
    b.write('fLaC', 0, 'ascii');
    b[4] = 0x80; // last metadata block, type 0
    b.writeUIntBE(34, 5, 3);
    const packed = (BigInt(rate) << 44n) | (BigInt(channels - 1) << 41n) | (BigInt(bits - 1) << 36n) | BigInt(frames);
    b.writeBigUInt64BE(packed, 18);
    return b;
  };

  it('reads rate, channels, depth and length from FLAC, past 32 bits of frames too', () => {
    expect(parseStemHeader(flac(48_000, 2, 16, 2_880_000))).toEqual({ format: 'flac', channels: 2, sampleRate: 48_000, bitsPerSample: 16, frames: 2_880_000, duration: 60 });
    expect(parseFlacHeader(flac(96_000, 6, 24, 2 ** 33 + 5))).toMatchObject({ channels: 6, sampleRate: 96_000, bitsPerSample: 24, frames: 2 ** 33 + 5 });
  });

  it('rejects files that are neither, or cut short of STREAMINFO', () => {
    expect(() => parseStemHeader(Buffer.from('ID3 this is an mp3, honest'))).toThrow();
    const seekFirst = flac(48_000, 2, 16, 1);
    seekFirst[4] = 3;
    expect(() => parseFlacHeader(seekFirst)).toThrow(/STREAMINFO/);
  });

  it('knows which files are stems', () => {
    expect(['a.wav', 'b.flac', 'c.mp3', 'readme.md'].filter(isStemFile)).toEqual(['a.wav', 'b.flac']);
  });
});
