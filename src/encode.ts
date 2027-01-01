// Import both builds here and not with import(), which splits the code. Vite 5 to 7
// can't build that in a worker by default. Each build only fetches its Wasm when it loads.
import initSingle, {
  GifEncoder as SingleGifEncoder,
} from '../pkg/gifski_wasm.js';
import initThreaded, {
  GifEncoder as ThreadedGifEncoder,
  initThreadPool,
} from '../pkg-parallel/gifski_wasm.js';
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
  await initSingle(
    module === undefined ? undefined : { module_or_path: module }
  );
  return { GifEncoder: SingleGifEncoder };
}

let threaded: Promise<Codec> | undefined;

// Shared so that a second init() reuses the thread pool instead of starting another
function loadThreaded(threads: number, module?: InitInput): Promise<Codec> {
  if (!threaded) {
    threaded = (async () => {
      await initThreaded(
        module === undefined ? undefined : { module_or_path: module }
      );
      await initThreadPool(threads);
      return { GifEncoder: ThreadedGifEncoder };
    })();
    threaded.catch(() => {
      threaded = undefined;
    });
  }
  return threaded;
}

/** The encoder blocks while it waits for its threads, which browsers only allow in a worker. */
function canUseThreads(): boolean {
  const isWorker =
    typeof self !== 'undefined' &&
    typeof WorkerGlobalScope !== 'undefined' &&
    self instanceof WorkerGlobalScope;
  // Safari before 16.4 can't start a worker from inside a worker
  return isWorker && typeof Worker !== 'undefined' && hasThreads();
}

export const { init, encode } = createEncode(({ module, threads }) => {
  // A module runs on one thread unless the caller also asks for threads
  const count =
    threads ??
    (module === undefined ? globalThis.navigator?.hardwareConcurrency : 1) ??
    1;
  if (count > 1 && canUseThreads()) {
    // Some bundlers copy the worker file without the file it imports
    return loadThreaded(count, module).catch(() => loadSingle());
  }
  return loadSingle(module);
});

export default encode;
