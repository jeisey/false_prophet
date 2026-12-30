export interface WavInfo {
  format: number;
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  dataOffset: number;
  dataSize: number;
  frames: number;
  duration: number;
}
export function parseWavHeader(buf: Buffer): WavInfo;

export interface StemInfo {
  /** 1 = PCM WAV. */
  format: number | 'flac';
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  frames: number;
  duration: number;
}
export const STEM_EXTENSIONS: string[];
export function isStemFile(name: string): boolean;
export function parseStemHeader(buf: Buffer): StemInfo;
export function parseFlacHeader(buf: Buffer): StemInfo & { format: 'flac' };
