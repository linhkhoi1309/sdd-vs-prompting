// Config used only by the grader: runs the hidden tests copied into <grade dir>/__grader__/
// and ignores whatever tests or config the agent wrote.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['__grader__/**/*.test.ts'],
    testTimeout: 10_000,
    fileParallelism: false,
    cache: false,
  },
});
