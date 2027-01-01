# Changelog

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
