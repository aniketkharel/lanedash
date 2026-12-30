import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { generateOfflineCache } from './scripts/update-offline.mjs';

const three = fileURLToPath(new URL('./vendor/three/three.module.min.js', import.meta.url));

function offlinePlugin() {
  let output;
  return {
    name: 'scattershift-offline',
    apply: 'build',
    configResolved(config) {
      output = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      await generateOfflineCache(output);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [svelte(), offlinePlugin()],
  resolve: { alias: { three } },
  build: { target: 'es2020', rollupOptions: { output: { manualChunks: { three: [three] } } } },
});
