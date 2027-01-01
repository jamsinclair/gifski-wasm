# gifski-wasm

Make high-quality animated GIFs from JavaScript with [gifski](https://github.com/ImageOptim/gifski).

Works in browsers, Node.js, Deno, Bun and Cloudflare Workers. You use the same import in all of them, with no setup.

> gifski converts video frames to GIF animations using pngquant's fancy features for efficient cross-frame palettes and temporal dithering. It produces animated GIFs that use thousands of colors per frame.

Powered by WebAssembly ⚡️.

An example app that creates a gif from uploaded frames can be viewed at https://gifski-wasm.netlify.app.

## Installation

```shell
npm i -S gifski-wasm
# Or your favourite package manager alternative
```

**License:** AGPL-3.0-or-later, the same as gifski. [Check what that means for your project](#license) before you use it.

## Usage

Import `encode` and call it. The Wasm loads on first use.

```js
import encode from 'gifski-wasm';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const frames = [];

for (let x = 0; x < canvas.width; x += 10) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillRect(x, 20, 40, 40);
  frames.push({
    imageData: ctx.getImageData(0, 0, canvas.width, canvas.height),
    duration: 50,
  });
}

const gif = await encode({ frames });
```

### Where it runs

| Runtime            | Threads                                                                    |
| ------------------ | -------------------------------------------------------------------------- |
| Browsers           | On by default in a Web Worker, if your page [sends two headers](#browsers) |
| Node.js 20+        | Call [`init({ threads: 4 })`](#nodejs-deno-and-bun). Needs Node.js 22+     |
| Deno and Bun       | Call [`init({ threads: 4 })`](#nodejs-deno-and-bun)                        |
| Cloudflare Workers | One thread only. [See the example](/examples/cloudflare-worker-esm-format) |

### encode(options): Promise&lt;Uint8Array&gt;

Encodes frames as an animated GIF. All the frames must be the same size.

Give the timing in one of these ways:

```js
// A duration for each frame, in milliseconds
await encode({
  frames: [
    { imageData, duration: 100 },
    { imageData: next, duration: 250 },
  ],
});

// The same duration for every frame
await encode({ frames: [imageData, next], fps: 12 });

// Durations in their own list
await encode({ frames: [imageData, next], frameDurations: [100, 250] });
```

#### options

- `frames`: at least one frame. Each is an `ImageData`, an object with `data`, `width` and `height`, or a `Uint8Array` or `Uint8ClampedArray` of RGBA pixels.
- `width`, `height`: the size of the frames. You only need these if the frames are raw pixels.
- `fps`: frames per second.
- `frameDurations`: the duration of each frame, in milliseconds.
- `quality`: from `1` to `100`. Defaults to `80`.
- `loopCount`: how many times to play the animation. Defaults to `0`, which means forever.
- `resizeWidth`, `resizeHeight`: the size of the GIF. Set one to keep the proportions. gifski can only make frames smaller.
- `repeat`: the older form of `loopCount`. It counts the plays after the first, and `-1` means forever.

gifski makes large animations smaller unless you set a size. A 1280x720 animation becomes 640x360. To keep the full size, set `resizeWidth` to the width of your frames.

Browsers slow down very short frames, so the shortest duration is 20ms. GIF stores durations in steps of 10ms. The encoder spreads the rounding over the frames, so the total time stays right.

If an option is wrong, `encode` rejects with a `TypeError` that says what to change.

#### With jSquash

You can pass in what `decodeAnimated` from [@jsquash/gif](https://github.com/jamsinclair/jSquash/tree/main/packages/gif) or [@jsquash/webp](https://github.com/jamsinclair/jSquash/tree/main/packages/webp) returns:

```js
import { decodeAnimated } from '@jsquash/webp';
import encode from 'gifski-wasm';

const animation = await decodeAnimated(webpBuffer);
const gif = await encode({ ...animation, quality: 90 });
```

## Use threads

In our test, eight threads encoded an animation over four times faster than one.

### Node.js, Deno and Bun

These use one thread unless you ask for more:

```js
import encode, { init } from 'gifski-wasm';

await init({ threads: 4 });
const gif = await encode({ frames, width: 640, height: 360, fps: 12 });
```

- Threads need Node.js 22 or later.
- Call `init` once, before `encode`. You can't change the number of threads after they start, and `init` throws if you try.
- `encode` still blocks the thread that calls it. In a server, call it from a [worker thread](https://nodejs.org/api/worker_threads.html).
- If you bundle your server, keep `gifski-wasm` external. The threads load their own files from the package.

If you can run the native [gifski](https://github.com/ImageOptim/gifski) command instead, it's faster.

### Browsers

`encode` uses threads by itself when it can. To turn them on:

1. Move your calls to `encode` into a [Web Worker](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers).
1. Send these headers with your page ([browsers require them](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer#security_requirements)):
   - `Cross-Origin-Opener-Policy: same-origin`
   - `Cross-Origin-Embedder-Policy: require-corp`

It starts a thread for each CPU core. To use fewer, call `init({ threads: 4 })` before `encode`. If the browser can't start threads, `encode` uses one.

You no longer need to import from `gifski-wasm/multi-thread`, but it still works.

[See the example project](/examples/simple-gif-creator/).

### Cloudflare Workers

Workers can't start threads, so `encode` always uses one there. [See the example Worker](/examples/cloudflare-worker-esm-format).

## Load the Wasm yourself

You don't need this in most projects. Call `init` to choose the Wasm file, for example in a bundled server:

```js
import encode, { init } from 'gifski-wasm';

// Compiled from gifski-wasm/pkg/gifski_wasm_bg.wasm
await init({ module: gifskiModule });
const gif = await encode({ frames, fps: 12 });
```

`module` can be a compiled `WebAssembly.Module`, bytes, a URL or a `Response`. It runs on one thread. To use threads in a browser, pass the file from `pkg-parallel` and set `threads` too: `init({ module, threads: 4 })`.

The older form, `init(module)`, still works. The [legacy Cloudflare Worker example](/examples/cloudflare-worker-legacy/README.md) uses it.

## Browser support

Runs in Chrome 96+, Firefox 79+ and Safari 15+.

## Known Issues

### Issues with Vite and Vue build environments

The wasm file may not be served or bundled by Vite correctly.

To solve this update your `vite.config.js` file with the `optimizeDeps` property with the module name in the exclude array.

```js
import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: {
    exclude: ['gifski-wasm'],
  },
});
```

## License

[AGPL-3.0-or-later](./LICENSE). This package contains [gifski](https://github.com/ImageOptim/gifski) by Kornel Lesiński, compiled to WebAssembly, and uses the same license.

The AGPL covers websites and servers as well as software you distribute. If people use your app and it includes this package, you may need to share your app's source code under the same license.

If that doesn't suit your project, gifski's author offers [other licenses for gifski](https://github.com/ImageOptim/gifski#license).

The source for the compiled code is in this repository and in [gifski-lite](https://github.com/jamsinclair/gifski-lite), a fork of gifski.
