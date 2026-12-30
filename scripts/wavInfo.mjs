/**
 * Tiny RIFF/WAVE and FLAC header parsers shared by the verifier script and the tests.
 */

/** Every file extension a stem may use. Both are sample-exact, which the loop needs. */
export const STEM_EXTENSIONS = ['.wav', '.flac'];

/** @param {string} name */
export function isStemFile(name) {
  return STEM_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/**
 * Header of a stem in either format. `format` is 1 (PCM) for WAV and 'flac' for FLAC.
 * @param {Buffer} buf
 */
export function parseStemHeader(buf) {
  return buf.toString('ascii', 0, 4) === 'fLaC' ? parseFlacHeader(buf) : parseWavHeader(buf);
}

/**
 * The STREAMINFO block, which the format requires to come first.
 * @param {Buffer} buf
 */
export function parseFlacHeader(buf) {
  if (buf.toString('ascii', 0, 4) !== 'fLaC') throw new Error('Not a FLAC file');
  if ((buf[4] & 0x7f) !== 0 || buf.readUIntBE(5, 3) < 34) throw new Error('Missing STREAMINFO block');
  const at = 8 + 10; // after the block and frame size limits
  const sampleRate = buf.readUIntBE(at, 3) >> 4;
  const channels = ((buf[at + 2] >> 1) & 7) + 1;
  const bitsPerSample = (((buf[at + 2] & 1) << 4) | (buf[at + 3] >> 4)) + 1;
  const frames = (buf[at + 3] & 15) * 2 ** 32 + buf.readUInt32BE(at + 4);
  return { format: 'flac', channels, sampleRate, bitsPerSample, frames, duration: frames / sampleRate };
}

/** @param {Buffer} buf */
export function parseWavHeader(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Not a RIFF/WAVE file');
  }
  let offset = 12;
  let fmt = null;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ') {
      fmt = {
        format: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      dataOffset = body;
      dataSize = size;
      break;
    }
    offset = body + size + (size % 2);
  }
  if (!fmt || dataOffset < 0) throw new Error('Missing fmt or data chunk');
  const bytesPerFrame = fmt.channels * (fmt.bitsPerSample / 8);
  const frames = dataSize / bytesPerFrame;
  return { ...fmt, dataOffset, dataSize, frames, duration: frames / fmt.sampleRate };
}
