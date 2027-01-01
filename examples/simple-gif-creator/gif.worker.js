import encode, { init } from 'gifski-wasm';

// Load the Wasm and start the threads now, so the first GIF doesn't wait for them.
// If this fails, encode() tries again and reports the error.
const ready = init().catch(() => {});

// Encoding blocks the thread it runs on, so it happens here and not on the page.
// gifski-wasm also needs to be in a worker to use threads.
addEventListener('message', async ({ data: options }) => {
  try {
    await ready;
    const start = performance.now();
    const gif = await encode(options);
    postMessage({ gif, time: performance.now() - start }, [gif.buffer]);
  } catch (error) {
    postMessage({ error: error.message });
  }
});
