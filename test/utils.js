import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export const colors = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 0],
];

export function createFrame(width, height, [r, g, b]) {
  const frame = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < frame.length; i += 4) frame.set([r, g, b, 255], i);
  return frame;
}

export function createImage(width, height, color) {
  return { data: createFrame(width, height, color), width, height };
}

/** Moving gradients, so every frame has work for the encoder. */
export function createDetailedFrames(count, width, height) {
  return Array.from({ length: count }, (_, n) => {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        data.set([x * 3 + n * 9, y * 5, (x ^ y) + n, 255], (y * width + x) * 4);
      }
    }
    return { data, width, height };
  });
}

/** Reads the parts of a GIF that the tests check. */
export function readGif(gif) {
  const u16 = (i) => gif[i] | (gif[i + 1] << 8);
  const durations = [];
  let plays = 1;
  const skipBlocks = (i) => {
    while (gif[i] !== 0) i += gif[i] + 1;
    return i + 1;
  };
  let i = 13 + (gif[10] & 0x80 ? 3 * 2 ** ((gif[10] & 7) + 1) : 0);
  while (gif[i] !== 0x3b) {
    if (gif[i] === 0x21) {
      if (gif[i + 1] === 0xf9) durations.push(u16(i + 4) * 10);
      if (gif[i + 1] === 0xff) plays = u16(i + 16) ? u16(i + 16) + 1 : Infinity;
      i = skipBlocks(i + 2);
    } else {
      const flags = gif[i + 9];
      i = skipBlocks(i + 11 + (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0));
    }
  }
  return { width: u16(6), height: u16(8), durations, plays };
}

/** Runs a script in its own process, for tests that need a fresh module. */
export async function run(script, options) {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ['--input-type=module', '--eval', script],
    { timeout: 30000, ...options }
  );
  return stdout.trim();
}
