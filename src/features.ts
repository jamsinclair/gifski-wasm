/**
 * Adapted from wasm-feature-detect (Apache-2.0)
 * https://github.com/GoogleChromeLabs/wasm-feature-detect
 */

// A tiny module that uses shared memory and an atomic instruction
const THREADS_MODULE = [
  0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 5, 4, 1, 3, 1, 1,
  10, 11, 1, 9, 0, 65, 0, 254, 16, 2, 0, 26, 11,
];

export function threads(): boolean {
  try {
    // Throws when the page can't share memory with workers
    new MessageChannel().port1.postMessage(new SharedArrayBuffer(1));
    return WebAssembly.validate(new Uint8Array(THREADS_MODULE));
  } catch {
    return false;
  }
}
