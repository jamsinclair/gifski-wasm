import init, { wbg_rayon_start_worker } from '../pkg-parallel/gifski_wasm.js';

self.addEventListener(
  'message',
  async (event) => {
    const { module, memory, receiver } = (event as MessageEvent).data;
    await init({ module_or_path: module, memory });
    self.postMessage('ready');
    // Blocks this thread, which waits here for work
    wbg_rayon_start_worker(receiver);
  },
  { once: true }
);
