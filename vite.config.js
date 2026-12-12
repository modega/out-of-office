import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    target: 'es2022',
    sourcemap: true,
    // three.js alone is ~600 kB minified; the game code is small.
    chunkSizeWarningLimit: 800,
  },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
});
