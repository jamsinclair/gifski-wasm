# Changelog

## 2.4.0

### New Features

- Threads in Node.js, Deno and Bun. Call `init({ threads: 4 })` before `encode`. This needs Node.js 22 or later. In our test, eight threads were over four times faster than one.
- `import encode from 'gifski-wasm'` works in every runtime. It loads the right build for browsers, Node.js, Deno, Bun and Cloudflare Workers. The `/node` and `/cloudflare` imports still work.
- `width` and `height` are optional when the frames are `ImageData`.
- `loopCount` sets how many times the animation plays. You can pass in what `decodeAnimated` from @jsquash/gif or @jsquash/webp returns.
- One frame is enough to make a GIF.
- `gifski-wasm` uses threads in browsers by itself, in a Web Worker on a cross-origin isolated page. `gifski-wasm/multi-thread` still works and does the same.
- `init({ module })` loads a Wasm file you choose, and `init({ threads })` sets the number of threads.

### Fixes

- Threads build with the default settings of Vite 5, 6 and 7. They needed `worker.format: 'es'` before.
- `gifski-wasm/node` works from any folder. It looked for its Wasm file next to the folder you ran Node.js from.
- Fractions in `fps`, `frameDurations` and `duration` count. `fps: 0.5` used to make 20ms frames.
- Wrong options give a `TypeError` that says what to change, instead of `RuntimeError: unreachable`.
- The types accept frames that have their own `duration`.

### Improvements

- Uses about half the memory in Node.js on one thread, because it copies frames one at a time.
- Removes the `wasm-feature-detect` dependency.
- The README explains the license.

### Changes to check

- Options that were ignored or rounded before can now throw, such as `quality: 150` or a number passed as a string.
- `init(module)` from `gifski-wasm/multi-thread` runs on one thread. Use `init({ module, threads })` to load a threaded file.
- `init` resolves to nothing. It used to resolve to the internal Wasm exports.

## 2.3.0

### Performance Improvements

- Multi-threaded encoding takes about 35-45% less time and uses much less memory. Threads no longer wait on each other, which could cause encoding to hang ([#5](https://github.com/jamsinclair/gifski-wasm/issues/5)).
- The wasm files are about 15-18% smaller.

### Improvements

- Updates to gifski 1.35.0. GIFs may be slightly larger than before (3.7% in our test).

### Browser support

- Built with a newer Rust version, which needs Chrome 96+, Firefox 79+ or Safari 15+.

## 2.2.0

### Improvements

- Add `cloudflare` and `node` modules to make it easier to use in those environments. See the [README.md](./README.md) for more information.
- Support `frames` type used in [jsquash/webp](https://github.com/jamsinclair/jsquash/tree/main/packages/webp) for animated webp images. Easier interoperability between the two libraries.
- Drops the need for polyfilling ImageData. It anticipates an ImageData like object.

## 2.1.1

### Improvements

- Additionally, expose the `encode` function as a named export.

## 2.1.0

### New Features

- Adds support for custom frame durations. Instead of using a single fps value for all frames, you can now specify a custom duration for each frame.
  - The array of frame durations must be the same length as the frames array.
  - Each value in the array will be the duration of the corresponding frame in milliseconds.

## 2.0.2

### Fix multi-threaded import

- v2.0.1 was broken due to it missing the worker helpers. This release fixes that.

## 2.0.1

### Performance Improvements

- Noticeable speed improvement copying frame data from js to wasm. Faster encoding.

## 2.0.0

### Breaking Changes

- Upgrades to latest upstream gifski
- Adds multi-threading support using `wasm-bindgen-rayon`
