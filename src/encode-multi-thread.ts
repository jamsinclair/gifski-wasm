import { createEncode, type Codec, type InitInput } from './codec.js';
import { threads as hasThreads } from './features.js';
import { setCreateWorker } from './threads.js';

export type { InitInput, InitOptions } from './codec.js';
export type { AnimatedFrame, EncodeOptions, ImageLike } from './options.js';

// Keep the URL inside new Worker(). Bundlers look for that pattern.
setCreateWorker(
  () =>
    new Worker(new URL('./thread-worker.js', import.meta.url), {
      type: 'module',
    })
);

async function loadSingle(module?: InitInput): Promise<Codec> {
  const { default: init, GifEncoder } = await import('../pkg/gifski_wasm.js');
  await init(module === undefined ? undefined : { module_or_path: module });
  return { GifEncoder };
}

let threaded: Promise<Codec> | undefined;

// Shared so that a second init() reuses the thread pool instead of starting another
function loadThreaded(threads: number, module?: InitInput): Promise<Codec> {
  if (!threaded) {
    threaded = (async () => {
      const {
        default: init,
        initThreadPool,
        GifEncoder,
      } = await import('../pkg-parallel/gifski_wasm.js');
      await init(module === undefined ? undefined : { module_or_path: module });
      await initThreadPool(threads);
      return { GifEncoder };
    })();
    threaded.catch(() => {
      threaded = undefined;
    });
  }
  return threaded;
}

export const { init, encode } = createEncode(
  ({ module, threads = globalThis.navigator?.hardwareConcurrency ?? 1 }) => {
    const isWorker =
      typeof self !== 'undefined' &&
      typeof WorkerGlobalScope !== 'undefined' &&
      self instanceof WorkerGlobalScope;
    // Safari before 16.4 can't start a worker from inside a worker
    const canStartWorkers = typeof Worker !== 'undefined';

    // The encoder blocks while it waits for its threads, which browsers only allow in a worker
    if (threads > 1 && isWorker && canStartWorkers && hasThreads()) {
      // Some bundlers copy the worker file without the file it imports
      return loadThreaded(threads, module).catch(() => loadSingle());
    }
    return loadSingle(module);
  }
);

export default encode;
