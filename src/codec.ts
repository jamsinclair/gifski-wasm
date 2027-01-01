import type { GifEncoder as WasmGifEncoder } from '../pkg/gifski_wasm.js';
import { readOptions, type EncodeOptions } from './options.js';

/** What the init functions that wasm-bindgen generates accept. */
export type InitInput =
  | RequestInfo
  | URL
  | Response
  | BufferSource
  | WebAssembly.Module;

export interface InitOptions {
  /** Wasm to use instead of the file gifski-wasm would load. */
  module?: InitInput;
  /** Number of threads. For Node.js, Deno, Bun and `gifski-wasm/multi-thread`. Other builds use one thread. */
  threads?: number;
}

export interface Codec {
  GifEncoder: typeof WasmGifEncoder;
}

/** Loads one build. `options` is what the user passed to `init`, if anything. */
export type Loader = (options: InitOptions) => Promise<Codec>;

export function createEncode(load: Loader) {
  let ready: Promise<Codec> | undefined;

  function start(options: InitOptions): Promise<Codec> {
    const next = load(options);
    ready = next;
    // Forget a failed load so the next call can try again
    next.catch(() => {
      if (ready === next) ready = undefined;
    });
    return next;
  }

  /**
   * Loads the Wasm. You only need this to choose the number of threads or the Wasm file.
   * `init(module)` still works, and means `init({ module })`.
   */
  async function init(options?: InitOptions | InitInput): Promise<void> {
    await start(readInitOptions(options));
  }

  /** Encodes frames as an animated GIF. */
  async function encode(options: EncodeOptions): Promise<Uint8Array> {
    const animation = readOptions(options);
    const { GifEncoder } = await (ready ?? start({}));
    const encoder = new GifEncoder(
      animation.width,
      animation.height,
      animation.quality,
      animation.repeat,
      animation.resizeWidth,
      animation.resizeHeight
    );
    try {
      for (const { data, timestamp } of animation.frames) {
        encoder.add_frame(data as Uint8Array, timestamp);
      }
      const gif = encoder.finish();
      encoder.free();
      return gif;
    } catch (cause) {
      if (cause instanceof WebAssembly.RuntimeError) {
        // The encoder can't be freed after a crash
        throw Object.assign(
          new Error(
            'gifski crashed. The animation may be too large for the memory that Wasm can use.'
          ),
          { cause }
        );
      }
      encoder.free();
      throw cause;
    }
  }

  return { init, encode };
}

function readInitOptions(
  options: InitOptions | InitInput | undefined
): InitOptions {
  if (options === undefined) return {};
  if (!isPlainObject(options)) return { module: options as InitInput };
  const { module, threads } = options as InitOptions;
  if (threads !== undefined && (!Number.isInteger(threads) || threads < 1)) {
    throw new TypeError('init({ threads }) needs a whole number above 0.');
  }
  return { module, threads };
}

function isPlainObject(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  // The second check is for objects from another realm
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}
