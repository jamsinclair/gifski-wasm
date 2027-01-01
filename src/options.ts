export type Pixels = Uint8Array | Uint8ClampedArray;

/** `ImageData`, or an object like it. */
export type ImageLike =
  | ImageData
  | { data: Pixels; width: number; height: number };

export interface AnimatedFrame {
  /** The whole picture, not only the part that changed. */
  imageData: ImageLike | Pixels;
  /** How long to show the frame, in milliseconds. */
  duration: number;
}

interface BaseEncodeOptions {
  /** Width of the input frames. Only needed if the frames are raw pixels. */
  width?: number;
  /** Height of the input frames. Only needed if the frames are raw pixels. */
  height?: number;
  /** From 1 to 100. Defaults to 80. */
  quality?: number;
  /** How many times to play the animation. Defaults to 0, which means forever. */
  loopCount?: number;
  /**
   * How many times to repeat the animation after it plays once. -1 means forever.
   * @deprecated Use `loopCount`, which counts every play.
   */
  repeat?: number;
  resizeWidth?: number;
  resizeHeight?: number;
}

/** Each frame has its own duration. You can pass the result of any jSquash `decodeAnimated`. */
export interface TimedEncodeOptions extends BaseEncodeOptions {
  frames: readonly AnimatedFrame[];
  fps?: undefined;
  frameDurations?: undefined;
}

export interface FpsEncodeOptions extends BaseEncodeOptions {
  frames: ReadonlyArray<ImageLike | Pixels>;
  /** Frames per second. Every frame gets the same duration. */
  fps: number;
  frameDurations?: undefined;
}

export interface FrameDurationsEncodeOptions extends BaseEncodeOptions {
  frames: ReadonlyArray<ImageLike | Pixels>;
  fps?: undefined;
  /** The duration of each frame, in milliseconds. */
  frameDurations: ArrayLike<number>;
}

export type EncodeOptions =
  | TimedEncodeOptions
  | FpsEncodeOptions
  | FrameDurationsEncodeOptions;

/** What the encoder needs, after the checks. */
export interface Animation {
  frames: { data: Pixels; timestamp: number }[];
  width: number;
  height: number;
  quality: number;
  /** Repeats after the first play. `undefined` means forever. */
  repeat: number | undefined;
  resizeWidth: number | undefined;
  resizeHeight: number | undefined;
}

const MAX_SIZE = 65535;
const MAX_LOOP_COUNT = 65535;

/** Checks the options, so that mistakes give a clear error before any Wasm runs. */
export function readOptions(options: EncodeOptions): Animation {
  const input: readonly unknown[] = options?.frames;
  if (!Array.isArray(input) || input.length === 0) {
    throw new TypeError(
      'encode() needs at least one frame: encode({ frames: [{ imageData, duration }] }).'
    );
  }

  const images = input.map((frame, index) =>
    readImage(isTimed(frame) ? frame.imageData : frame, index)
  );
  const width = options.width ?? images[0].width;
  const height = options.height ?? images[0].height;
  if (width === undefined || height === undefined) {
    throw new TypeError(
      'encode() needs a width and height when the frames are raw pixels.'
    );
  }
  if (!isSize(width) || !isSize(height)) {
    throw new TypeError(
      `width and height must be whole numbers from 1 to ${MAX_SIZE}, and this animation is ${width}x${height}.`
    );
  }
  images.forEach((image, index) => {
    if (
      (image.width ?? width) !== width ||
      (image.height ?? height) !== height
    ) {
      throw new TypeError(
        `All frames must be ${width}x${height}, and frame ${index} is ${image.width}x${image.height}.`
      );
    }
    if (image.data.length !== width * height * 4) {
      throw new TypeError(
        `Frame ${index} must have ${width * height * 4} bytes of RGBA pixels for ${width}x${height}, and has ${image.data.length}.`
      );
    }
  });

  const timestamps = readTimestamps(options, input);
  return {
    frames: images.map(({ data }, index) => ({
      data,
      timestamp: timestamps[index],
    })),
    width,
    height,
    quality: readQuality(options.quality),
    repeat: readRepeat(options),
    resizeWidth: readResize('resizeWidth', options.resizeWidth),
    resizeHeight: readResize('resizeHeight', options.resizeHeight),
  };
}

function isTimed(frame: unknown): frame is AnimatedFrame {
  return (
    typeof frame === 'object' &&
    frame !== null &&
    ('imageData' in frame || 'duration' in frame)
  );
}

function readImage(
  image: unknown,
  index: number
): { data: Pixels; width?: number; height?: number } {
  if (isPixels(image)) return { data: image };
  // JSON has no typed arrays, so plain arrays work too
  if (Array.isArray(image)) return { data: Uint8Array.from(image) };
  const { data, width, height } = (image ?? {}) as Partial<ImageData>;
  if (!isPixels(data)) {
    throw new TypeError(
      `Frame ${index} must be ImageData, or a Uint8Array or Uint8ClampedArray of RGBA pixels.`
    );
  }
  return { data, width, height };
}

// Not instanceof, because pixels can come from another realm such as an iframe or a test runner
function isPixels(value: unknown): value is Pixels {
  const tag = Object.prototype.toString.call(value);
  return tag === '[object Uint8Array]' || tag === '[object Uint8ClampedArray]';
}

/**
 * Returns when each frame starts, in seconds.
 * gifski takes the first timestamp as the duration of the last frame.
 */
function readTimestamps(
  { fps, frameDurations }: EncodeOptions,
  frames: readonly unknown[]
): number[] {
  const timed = frames.some(isTimed);
  const given = [timed, fps != null, frameDurations != null].filter(Boolean);
  if (given.length !== 1) {
    throw new TypeError(
      'encode() needs one kind of timing: a duration on every frame, or fps, or frameDurations.'
    );
  }

  if (fps != null) {
    if (!Number.isFinite(fps) || fps <= 0) {
      throw new TypeError(`fps must be a number above 0, and is ${fps}.`);
    }
    return frames.map((_, index) => (index + 1) * (1 / fps));
  }

  if (frameDurations != null && frameDurations.length !== frames.length) {
    throw new TypeError(
      `frameDurations must have one duration for each frame. There are ${frameDurations.length} durations and ${frames.length} frames.`
    );
  }
  const durations = frames.map((frame, index) => {
    const duration = frameDurations
      ? frameDurations[index]
      : (frame as AnimatedFrame).duration;
    if (!Number.isFinite(duration) || duration < 0) {
      throw new TypeError(
        `Frame ${index} needs a duration in milliseconds, and has ${duration}.`
      );
    }
    return duration / 1000;
  });
  let time = durations[durations.length - 1];
  return durations.map((duration) => {
    const start = time;
    time += duration;
    return start;
  });
}

function readQuality(quality: number | null = 80): number {
  const value = quality ?? 80;
  if (!Number.isFinite(value) || value < 1 || value > 100) {
    throw new TypeError(
      `quality must be a number from 1 to 100, and is ${value}.`
    );
  }
  return Math.round(value);
}

function readRepeat({ loopCount, repeat }: EncodeOptions): number | undefined {
  if (loopCount != null && repeat != null) {
    throw new TypeError('encode() takes loopCount or repeat, not both.');
  }
  if (loopCount != null) {
    if (
      !Number.isInteger(loopCount) ||
      loopCount < 0 ||
      loopCount > MAX_LOOP_COUNT
    ) {
      throw new TypeError(
        `loopCount must be a whole number from 0 to ${MAX_LOOP_COUNT}, and is ${loopCount}.`
      );
    }
    // GIF stores the repeats after the first play
    return loopCount === 0 ? undefined : loopCount - 1;
  }
  if (repeat == null || repeat < 0) return undefined;
  if (!Number.isInteger(repeat) || repeat > MAX_LOOP_COUNT) {
    throw new TypeError(
      `repeat must be a whole number up to ${MAX_LOOP_COUNT}, and is ${repeat}.`
    );
  }
  return repeat;
}

function readResize(
  name: string,
  value: number | null | undefined
): number | undefined {
  if (value == null) return undefined;
  if (!isSize(value)) {
    throw new TypeError(
      `${name} must be a whole number from 1 to ${MAX_SIZE}, and is ${value}.`
    );
  }
  return value;
}

function isSize(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= MAX_SIZE;
}
