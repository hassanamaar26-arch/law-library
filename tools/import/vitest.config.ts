import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { globals: true, include: ['tools/import/run.import.ts'] } });
