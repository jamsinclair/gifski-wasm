import { defineConfig } from 'vite';

// These headers are required for multi-threading logic to work
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  server: {
    fs: {
      allow: ['../../', 'node_modules'],
    },
    headers,
  },
  preview: { headers },
  worker: {
    format: 'es',
  },
});
