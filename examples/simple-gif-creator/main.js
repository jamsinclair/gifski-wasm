const $ = (id) => document.getElementById(id);

const preview = $('preview');
const output = $('output');
const fps = $('fps');
const quality = $('quality');
const download = $('download');

const SAMPLE = Array.from(
  { length: 32 },
  (_, i) => `/sample/${String(i + 1).padStart(2, '0')}.webp`
);

let frames = []; // ImageBitmaps, all the same size
let thumbnails = [];
let busy = false;

/* Encoding */

const worker = new Worker(new URL('./gif.worker.js', import.meta.url), {
  type: 'module',
});

function encode(options) {
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) =>
      data.error ? reject(new Error(data.error)) : resolve(data);
    worker.onerror = () => reject(new Error('The encoder could not start.'));
    worker.postMessage(
      options,
      options.frames.map((frame) => frame.data.buffer)
    );
  });
}

function readPixels(bitmaps) {
  const { width, height } = bitmaps[0];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return bitmaps.map((bitmap) => {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, width, height);
  });
}

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || !frames.length) return;
  setBusy(true);
  showMessage('Creating your GIF…');
  document.body.classList.add('encoding');
  try {
    const { gif, time } = await encode({
      frames: readPixels(frames),
      fps: fps.valueAsNumber,
      quality: quality.valueAsNumber,
    });
    await showGif(new Blob([gif], { type: 'image/gif' }), time);
  } catch (error) {
    showMessage(error.message, true);
  }
  document.body.classList.remove('encoding');
  setBusy(false);
});

/* Loading frames */

async function loadFrames(sources) {
  const blobs = await Promise.all(sources);
  const bitmaps = await Promise.all(
    blobs.map((blob) =>
      createImageBitmap(blob).catch(() => {
        throw new Error(`Can't read ${blob.name ?? 'an image'}.`);
      })
    )
  );
  const [{ width, height }] = bitmaps;
  const odd = bitmaps.findIndex(
    (bitmap) => bitmap.width !== width || bitmap.height !== height
  );
  if (odd !== -1) {
    throw new Error(
      `All images must be the same size. The first is ${width}×${height} and image ${odd + 1} is ${bitmaps[odd].width}×${bitmaps[odd].height}.`
    );
  }

  frames.forEach((frame) => frame.close());
  frames = bitmaps;
  showThumbnails(blobs);
  preview.width = width;
  preview.height = height;
  $('glow').getContext('2d').drawImage(frames[0], 0, 0, 32, 18);
  showPreview();
}

async function useFiles(files) {
  const images = [...files]
    .filter((file) => file.type.startsWith('image/'))
    // So that frame-2 comes before frame-10
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (busy || !files.length) return;
  if (!images.length) {
    showMessage('Only image files work here.', true);
    return;
  }
  setBusy(true);
  try {
    await loadFrames(images);
  } catch (error) {
    showMessage(error.message, true);
  }
  setBusy(false);
}

$('frames').addEventListener('change', async ({ target }) => {
  await useFiles(target.files);
  target.value = ''; // So that choosing the same files again works
});

addEventListener('dragover', (event) => {
  event.preventDefault();
  document.body.classList.add('dropping');
});
addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) document.body.classList.remove('dropping');
});
addEventListener('drop', (event) => {
  event.preventDefault();
  document.body.classList.remove('dropping');
  useFiles(event.dataTransfer.files);
});

/* Showing things */

function setBusy(value) {
  busy = value;
  $('controls').disabled = value;
  $('start').disabled = !frames.length;
}

function showMessage(text, isError = false) {
  $('message').textContent = text;
  $('form').classList.toggle('error', isError);
}

function showThumbnails(blobs) {
  thumbnails.forEach((url) => URL.revokeObjectURL(url));
  thumbnails = blobs.map((blob) => URL.createObjectURL(blob));
  $('strip').replaceChildren(
    ...thumbnails.map((url, index) => {
      const item = document.createElement('li');
      const image = new Image();
      image.src = url;
      image.alt = `Frame ${index + 1}`;
      item.append(image);
      return item;
    })
  );
  $('strip').scrollLeft = 0;
}

function showPreview() {
  URL.revokeObjectURL(download.href);
  output.hidden = true;
  download.hidden = true;
  preview.hidden = false;
  $('badge').textContent = 'Preview';
  const count = `${frames.length} ${frames.length === 1 ? 'frame' : 'frames'}`;
  showMessage(`${count}, ${preview.width}×${preview.height}`);
}

async function showGif(blob, time) {
  output.src = download.href = URL.createObjectURL(blob);
  await output.decode();
  const update = () => {
    output.hidden = false;
    download.hidden = false;
    preview.hidden = true;
    $('badge').textContent = 'GIF';
    showMessage(
      `${formatSize(blob.size)}, ${output.naturalWidth}×${output.naturalHeight}, made in ${(time / 1000).toFixed(1)} s`
    );
  };
  if (document.startViewTransition) {
    await document.startViewTransition(update).updateCallbackDone;
  } else {
    update();
  }
}

function formatSize(bytes) {
  return bytes < 1e6
    ? `${Math.ceil(bytes / 1e3)} KB`
    : `${(bytes / 1e6).toFixed(1)} MB`;
}

// The GIF has the old settings after a change, so go back to the preview
function readSettings() {
  for (const input of [fps, quality]) {
    const { id, min, max, value } = input;
    $(`${id}-value`).textContent = value;
    $(`code-${id}`).textContent = value;
    input.style.setProperty(
      '--progress',
      `${((value - min) / (max - min)) * 100}%`
    );
  }
  if (frames.length) showPreview();
}
fps.addEventListener('input', readSettings);
quality.addEventListener('input', readSettings);

// Play the frames on the canvas at the chosen speed
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let shown;
function play(now) {
  const time = reducedMotion.matches ? 0 : now / 1000;
  const frame = frames[Math.floor(time * fps.value) % frames.length];
  if (frame && frame !== shown && !preview.hidden) {
    const ctx = preview.getContext('2d');
    ctx.clearRect(0, 0, preview.width, preview.height);
    ctx.drawImage(frame, 0, 0);
    shown = frame;
  }
  requestAnimationFrame(play);
}

$('install').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('npm i gifski-wasm');
    $('install-hint').textContent = 'Copied';
  } catch {
    $('install-hint').textContent = "Couldn't copy";
  }
  setTimeout(() => ($('install-hint').textContent = 'Copy'), 2000);
});

/* Start with the sample */

async function loadSample() {
  setBusy(true);
  try {
    await loadFrames(
      SAMPLE.map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Couldn't load the sample.");
        return response.blob();
      })
    );
  } catch (error) {
    showMessage(`${error.message} You can still use your own images.`, true);
  }
  setBusy(false);
}

readSettings();
requestAnimationFrame(play);
loadSample();
