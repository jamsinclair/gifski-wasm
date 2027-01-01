import { mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'ava';
import defaultEncode, { encode, init } from 'gifski-wasm';
import nodeEncode from 'gifski-wasm/node';
import multiThreadEncode from 'gifski-wasm/multi-thread';
import {
  colors,
  createDetailedFrames,
  createFrame,
  createImage,
  readGif,
  run,
} from './utils.js';

const images = colors.map((color) => createImage(8, 6, color));

test('every entry point loads the same encoder in Node.js', (t) => {
  t.is(encode, defaultEncode);
  t.is(nodeEncode, encode);
  t.is(multiThreadEncode, encode);
  t.is(typeof init, 'function');
});

test('works from any folder', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gifski-wasm-'));
  t.teardown(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'node_modules'));
  await symlink(
    fileURLToPath(new URL('..', import.meta.url)),
    path.join(dir, 'node_modules/gifski-wasm')
  );
  const script = `
    import encode from 'gifski-wasm';
    const frames = [new Uint8Array(64).fill(255), new Uint8Array(64).fill(99)];
    const gif = await encode({ frames, width: 4, height: 4, fps: 5 });
    console.log(Buffer.from(gif).toString('latin1', 0, 6));
  `;
  t.is(await run(script, { cwd: dir }), 'GIF89a');
});

test('takes the result of a jSquash decodeAnimated', async (t) => {
  const gif = await encode({
    frames: [
      { imageData: images[0], duration: 100 },
      { imageData: images[1], duration: 250 },
      { imageData: images[2], duration: 400 },
    ],
    loopCount: 0,
  });
  t.true(gif instanceof Uint8Array);
  t.deepEqual(readGif(gif), {
    width: 8,
    height: 6,
    durations: [100, 250, 400],
    plays: Infinity,
  });
});

test('every way to give the same timing makes the same file', async (t) => {
  const frames = images.map(({ data }) => data);
  const size = { width: 8, height: 6 };
  const expected = await encode({ frames, ...size, fps: 10 });
  const durations = frames.map(() => 100);
  const others = [
    { frames: images, fps: 10 },
    { frames: images, frameDurations: durations },
    { frames, ...size, frameDurations: new Uint32Array(durations) },
    { frames: images.map((imageData) => ({ imageData, duration: 100 })) },
    { frames: frames.map((data) => Array.from(data)), ...size, fps: 10 },
  ];
  for (const options of others) t.deepEqual(await encode(options), expected);
});

test('keeps fractions in fps and durations', async (t) => {
  const slow = await encode({ frames: images, fps: 0.5 });
  t.deepEqual(readGif(slow).durations, [2000, 2000, 2000, 2000]);

  const sum = (values) => values.reduce((a, b) => a + b, 0);
  const frames = Array.from({ length: 30 }, (_, n) => images[n % 4]);
  const gif = await encode({ frames, frameDurations: frames.map(() => 33.4) });
  t.is(sum(readGif(gif).durations), 1000);
});

test('loopCount counts plays, and repeat counts the plays after the first', async (t) => {
  const plays = async (options) =>
    readGif(await encode({ frames: images, fps: 10, ...options })).plays;
  t.is(await plays({}), Infinity);
  t.is(await plays({ loopCount: 0 }), Infinity);
  t.is(await plays({ loopCount: 1 }), 1);
  t.is(await plays({ loopCount: 3 }), 3);
  t.is(await plays({ repeat: -1 }), Infinity);
  t.is(await plays({ repeat: 0 }), 1);
  t.is(await plays({ repeat: 2 }), 3);
});

test('encodes one frame', async (t) => {
  const gif = await encode({ frames: [{ imageData: images[0], duration: 0 }] });
  t.is(readGif(gif).durations.length, 1);
});

test('reads frames that are views into a larger buffer', async (t) => {
  const expected = await encode({ frames: images, fps: 10 });
  const size = 8 * 6 * 4;
  const buffer = new Uint8ClampedArray(size * 4 + 16);
  images.forEach(({ data }, n) => buffer.set(data, 16 + n * size));
  const frames = images.map((_, n) =>
    buffer.subarray(16 + n * size, 16 + (n + 1) * size)
  );
  const gif = await encode({ frames, width: 8, height: 6, fps: 10 });
  t.deepEqual(gif, expected);
});

test('resizes', async (t) => {
  const frames = createDetailedFrames(3, 64, 48);
  const size = async (options) => {
    const { width, height } = readGif(
      await encode({ frames, fps: 10, ...options })
    );
    return [width, height];
  };
  t.deepEqual(await size({}), [64, 48]);
  t.deepEqual(await size({ resizeWidth: 32 }), [32, 24]);
  t.deepEqual(await size({ resizeHeight: 12 }), [16, 12]);
});

test('halves a 1280x720 animation unless it gets a size', async (t) => {
  const frames = [
    createImage(1280, 720, colors[0]),
    createImage(1280, 720, colors[1]),
  ];
  t.is(readGif(await encode({ frames, fps: 10 })).width, 640);
  const gif = await encode({ frames, fps: 10, resizeWidth: 1280 });
  t.is(readGif(gif).width, 1280);
});

test('bad options throw a TypeError that says what is wrong', async (t) => {
  const raw = images.map(({ data }) => data);
  const cases = [
    [undefined, /at least one frame/],
    [{ frames: [], fps: 10 }, /at least one frame/],
    [{ frames: raw, fps: 10 }, /needs a width and height/],
    [{ frames: raw, width: 9, height: 6, fps: 10 }, /Frame 0 must have 216/],
    [{ frames: raw, width: 8.5, height: 6, fps: 10 }, /whole numbers/],
    [{ frames: [images[0], createImage(6, 8, colors[1])], fps: 1 }, /frame 1/],
    [{ frames: ['a'], fps: 10 }, /Frame 0 must be ImageData/],
    [{ frames: images }, /one kind of timing/],
    [{ frames: images, fps: 1, frameDurations: [1] }, /one kind of timing/],
    [{ frames: images, fps: 0 }, /fps must be/],
    [{ frames: images, frameDurations: [1, 2] }, /2 durations and 4 frames/],
    [{ frames: [{ imageData: images[0] }] }, /Frame 0 needs a duration/],
    [{ frames: [{ duration: 10 }] }, /Frame 0 must be ImageData/],
    [{ frames: images, fps: 1, quality: 101 }, /quality/],
    [{ frames: images, fps: 1, loopCount: -1 }, /loopCount/],
    [{ frames: images, fps: 1, loopCount: 1, repeat: 1 }, /not both/],
    [{ frames: images, fps: 1, resizeWidth: 0 }, /resizeWidth/],
  ];
  for (const [options, message] of cases) {
    await t.throwsAsync(encode(options), { instanceOf: TypeError, message });
  }
});

test('calls at the same time give the same files as calls in a row', async (t) => {
  const inputs = [1, 2, 3].map((n) => createDetailedFrames(4, 20 + n, 16));
  const call = (frames) => encode({ frames, fps: 10 });
  const expected = [];
  for (const frames of inputs) expected.push(await call(frames));
  t.deepEqual(await Promise.all(inputs.map(call)), expected);
});
