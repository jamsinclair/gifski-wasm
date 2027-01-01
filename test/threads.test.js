import { cp, mkdtemp, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'ava';
import { init, encode } from 'gifski-wasm';
import { createDetailedFrames, run } from './utils.js';

const frames = createDetailedFrames(30, 64, 48);
const hasThreads = parseInt(process.versions.node, 10) >= 22;
const threadTest = hasThreads ? test.serial : test.serial.skip;

// Serial, because the tests share one thread pool

test.serial('init({ threads }) rejects bad options', async (t) => {
  for (const threads of [0, -1, 1.5, NaN]) {
    await t.throwsAsync(init({ threads }), { instanceOf: TypeError });
  }
  await t.throwsAsync(init({ threads: 2, module: new Uint8Array(8) }), {
    instanceOf: TypeError,
  });
});

if (!hasThreads) {
  test.serial('Node.js 20 gets an error instead of a hang', async (t) => {
    await t.throwsAsync(init({ threads: 2 }), { message: /Node\.js 22/ });
    t.true((await encode({ frames, fps: 10 })) instanceof Uint8Array);
  });
}

threadTest(
  'threads give the same file as one thread, and start once',
  async (t) => {
    let started = 0;
    process.on('worker', () => started++);
    const single = await encode({ frames, fps: 10 });
    t.is(started, 0);

    await init({ threads: 2 });
    t.is(started, 2);
    for (let n = 0; n < 5; n++) {
      t.deepEqual(await encode({ frames, fps: 10 }), single);
    }

    await init({ threads: 2 });
    t.is(started, 2);
  }
);

threadTest('the number of threads cannot change', async (t) => {
  await init({ threads: 2 });
  await t.throwsAsync(init({ threads: 3 }), { message: /already using 2/ });
  t.true((await encode({ frames, fps: 10 })) instanceof Uint8Array);
});

threadTest('idle threads let the process exit', async (t) => {
  const script = `
    import { init, encode } from 'gifski-wasm';
    await init({ threads: 2 });
    const frames = [new Uint8Array(256).fill(255), new Uint8Array(256).fill(9)];
    const gif = await encode({ frames, width: 8, height: 8, fps: 5 });
    console.log(gif.length > 0);
  `;
  t.is(await run(script), 'true');
});

threadTest(
  'init rejects when a thread cannot load, and can try again',
  async (t) => {
    const dir = await mkdtemp(path.join(tmpdir(), 'gifski-wasm-'));
    t.teardown(() => rm(dir, { recursive: true, force: true }));
    const root = fileURLToPath(new URL('..', import.meta.url));
    for (const name of ['package.json', 'dist', 'pkg', 'pkg-parallel']) {
      await cp(path.join(root, name), path.join(dir, name), {
        recursive: true,
      });
    }
    const worker = path.join(dir, 'dist/thread-worker.node.js');
    await rename(worker, `${worker}.missing`);
    const copy = await import(
      pathToFileURL(path.join(dir, 'dist/node.js')).href
    );

    // `any`, because AVA doesn't recognise an error sent from a worker
    await t.throwsAsync(copy.init({ threads: 2 }), {
      any: true,
      message: /thread-worker/,
    });
    const single = await copy.encode({ frames, fps: 10 });

    await rename(`${worker}.missing`, worker);
    await copy.init({ threads: 2 });
    t.deepEqual(await copy.encode({ frames, fps: 10 }), single);
  }
);
