import encode, { init } from 'gifski-wasm';

// Encoding blocks the thread it runs on, so it happens here and not on the page.
// gifski-wasm also needs to be in a worker to use threads.
addEventListener('message', async ({ data: options }) => {
  try {
    // Loads the Wasm and starts the threads the first time, so the timer only counts encoding
    await init();
    const start = performance.now();
    const gif = await encode(options);
    postMessage({ gif, time: performance.now() - start }, [gif.buffer]);
  } catch (error) {
    postMessage({ error: error.message });
  }
});
