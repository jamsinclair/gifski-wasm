import initWasm, { GifEncoder } from '../pkg/gifski_wasm.js';
import wasm from '../pkg/gifski_wasm_bg.wasm';
import { createEncode } from './codec.js';

export type { InitInput, InitOptions } from './codec.js';
export type { AnimatedFrame, EncodeOptions, ImageLike } from './options.js';

// Wrangler gives a compiled module, and the types describe what the module exports
const wasmModule = wasm as unknown as WebAssembly.Module;

export const { init, encode } = createEncode(async ({ module }) => {
  await initWasm({ module_or_path: module ?? wasmModule });
  return { GifEncoder };
});

export default encode;
