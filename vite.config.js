import { defineConfig } from 'vite';
// base './' so the build works from any GitHub Pages sub-path
export default defineConfig({ base: './', build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 } });
