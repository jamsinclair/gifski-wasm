import { defineConfig } from 'vite';

// gifski-wasm needs these to use threads. The live site sets them in public/_headers
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  server: { headers },
  preview: { headers },
  // The dev server can't find the Wasm file without this
  optimizeDeps: { exclude: ['gifski-wasm'] },
});
