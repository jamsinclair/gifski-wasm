#!/bin/sh
set -e

rm -rf pkg-parallel
RUSTFLAGS='-C target-feature=+atomics,+bulk-memory,+mutable-globals -C link-arg=--shared-memory -C link-arg=--max-memory=1073741824 -C link-arg=--import-memory -C link-arg=--export=__wasm_init_tls -C link-arg=--export=__tls_size -C link-arg=--export=__tls_align -C link-arg=--export=__tls_base -C link-arg=--export=__heap_base' \
  wasm-pack build --target web -d pkg-parallel . \
  -- -Z build-std=panic_abort,std --features=parallel

# Start threads with our own files instead of the ones from wasm-bindgen-rayon.
# Those point a worker at its own file, which some bundlers can't build.
js=pkg-parallel/gifski_wasm.js
sed "s#'\./snippets/.*/workerHelpers\.js'#'../dist/threads.js'#" "$js" > "$js.tmp"
mv "$js.tmp" "$js"
grep -q "'../dist/threads.js'" "$js"
rm -r pkg-parallel/snippets

# Node.js, Deno and Bun start threads with worker_threads, so they get a copy that imports threads.node.js
sed "s#'../dist/threads\.js'#'../dist/threads.node.js'#" "$js" > pkg-parallel/gifski_wasm.node.js
grep -q "'../dist/threads.node.js'" pkg-parallel/gifski_wasm.node.js
cat > pkg-parallel/gifski_wasm.node.d.ts <<'TYPES'
export * from './gifski_wasm.js';
export { default } from './gifski_wasm.js';
TYPES
