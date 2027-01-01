import { readFile } from 'node:fs/promises';
import initWasm, { GifEncoder } from '../pkg/gifski_wasm.js';
import { createEncode, type Codec, type InitInput } from './codec.js';

export type { InitInput, InitOptions } from './codec.js';
export type { AnimatedFrame, EncodeOptions, ImageLike } from './options.js';

/** `getUrl` is a function so that a bad URL in a bundle gives this error too. */
async function readWasm(getUrl: () => URL): Promise<WebAssembly.Module> {
  try {
    return await WebAssembly.compile(await readFile(getUrl()));
  } catch (cause) {
    const error = new Error(
      'gifski-wasm could not load gifski_wasm_bg.wasm. If you bundle your server, keep gifski-wasm external or pass the file to init({ module }).'
    );
    throw Object.assign(error, { cause });
  }
}

async function loadSingle(module?: InitInput): Promise<Codec> {
  await initWasm({
    module_or_path:
      module ??
      (await readWasm(
        () => new URL('../pkg/gifski_wasm_bg.wasm', import.meta.url)
      )),
  });
  return { GifEncoder };
}

let pool: { threads: number; codec: Promise<Codec> } | undefined;

// The Wasm can only start one thread pool, so later calls share the first
function loadThreaded(threads: number): Promise<Codec> {
  if (pool && pool.threads !== threads) {
    throw new Error(
      `gifski-wasm is already using ${pool.threads} threads. You can't change the number once they start.`
    );
  }
  if (!pool) {
    const codec = startThreads(threads);
    pool = { threads, codec };
    codec.catch(() => {
      pool = undefined;
    });
  }
  return pool.codec;
}

/** On x64, Node.js 20 never wakes the threads, so starting them would hang. */
function checkThreadSupport(): void {
  const { node, deno, bun } = process.versions;
  if (deno === undefined && bun === undefined && parseInt(node, 10) < 22) {
    throw new Error(
      `gifski-wasm needs Node.js 22 or later to use threads, and this is ${node}. Remove the threads option to use one thread.`
    );
  }
}

async function startThreads(threads: number): Promise<Codec> {
  const {
    default: init,
    initThreadPool,
    GifEncoder,
  } = await import('../pkg-parallel/gifski_wasm.node.js');
  await init({
    module_or_path: await readWasm(
      () => new URL('../pkg-parallel/gifski_wasm_bg.wasm', import.meta.url)
    ),
  });
  await initThreadPool(threads);
  return { GifEncoder };
}

export const { init, encode } = createEncode(
  async ({ module, threads = 1 }) => {
    if (threads === 1) return loadSingle(module);
    if (module !== undefined) {
      throw new TypeError(
        'init() takes module or threads, not both. A custom module always runs on one thread.'
      );
    }
    checkThreadSupport();
    return loadThreaded(threads);
  }
);

export default encode;
