// Builds the theory page (Svelte + D3) into web/theory-app/. The output is committed: the site stays static.
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte({ compilerOptions: { css: 'injected' } })],
  publicDir: false,
  build: {
    outDir: 'web/theory-app',
    emptyOutDir: true,
    rollupOptions: { input: 'app/theory/main.js', output: { entryFileNames: 'theory.js', assetFileNames: '[name][extname]' } },
  },
});
