import { defineConfig } from 'vitest/config';
// Several tests boot 2 in-memory Postgres instances and run every migration; under a loaded full run that can pass the 5 s default.
export default defineConfig({ test: { testTimeout: 30000 } });
