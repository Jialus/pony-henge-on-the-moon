import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Vite copies public assets verbatim, so version the model request by its bytes.
const modelVersion = createHash('sha256')
  .update(readFileSync(new URL('./public/studio/bluebell.glb', import.meta.url)))
  .digest('hex').slice(0, 12);

export default defineConfig({
  define: { __BLUEBELL_VERSION__: JSON.stringify(modelVersion) },
  // Relative assets work under a GitHub Pages repository subdirectory.
  build: { rollupOptions: { input: ['index.html','playground.html', 'blue-pony/index.html', 'studio/index.html', 'rocker/index.html', 'jade/index.html', 'valentine/index.html', 'confetti/index.html', 'button/index.html', 'somewhere/index.html', 'somewhere/torch.html'] } },
  base: './',
});
