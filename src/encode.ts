import initWasm, { GifEncoder } from '../pkg/gifski_wasm.js';
import { createEncode } from './codec.js';

export type { InitInput, InitOptions } from './codec.js';
export type { AnimatedFrame, EncodeOptions, ImageLike } from './options.js';

export const { init, encode } = createEncode(async ({ module }) => {
  await initWasm(module === undefined ? undefined : { module_or_path: module });
  return { GifEncoder };
});

export default encode;
