import { readFile } from 'node:fs/promises';
import test from 'ava';
import { init, encode } from 'gifski-wasm';
import { colors, createImage } from './utils.js';

const frames = colors.map((color) => createImage(8, 8, color));
const wasm = new URL(
  import.meta.resolve('gifski-wasm/pkg/gifski_wasm_bg.wasm')
);

// Serial, and the failures first, because a successful load lasts

test.serial(
  'a failed load rejects, and the next call can succeed',
  async (t) => {
    await t.throwsAsync(init({ module: new Uint8Array([0, 1, 2, 3]) }));
    await init({ module: await WebAssembly.compile(await readFile(wasm)) });
    t.true((await encode({ frames, fps: 10 })) instanceof Uint8Array);
  }
);

test.serial('init(module) still works', async (t) => {
  await init(await readFile(wasm));
  await init(await WebAssembly.compile(await readFile(wasm)));
  t.true((await encode({ frames, fps: 10 })) instanceof Uint8Array);
});
