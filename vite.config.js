import { defineConfig } from 'vite';

export default defineConfig({
  // Relative assets work under a GitHub Pages repository subdirectory.
  build: { rollupOptions: { input: ['index.html', 'blue-pony/index.html', 'studio/index.html'] } },
  base: './',
});
