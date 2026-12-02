import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1200 },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // The testable layers: the app's modules and the pipeline's library.
      include: ['src/**/*.ts', 'scripts/lib/**/*.ts'],
      // Entry points that only wire the DOM, map, network or file system together. Keep them thin:
      // logic belongs in a covered module (see CLAUDE.md, rule 1).
      exclude: ['src/main.ts', 'src/**/*.d.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
