import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    // Use tsconfig.json's paths, so `@/…` means `src/…` in tests too.
    tsconfigPaths: true,
  },
  test: {
    projects: [
      {
        extends: true,
        oxc: { jsx: { runtime: 'automatic' } },
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.{ts,tsx}'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          environment: 'node',
          globalSetup: ['tests/integration/global-setup.ts'],
          setupFiles: ['tests/integration/setup.ts'],
          fileParallelism: false,
        },
      },
    ],
  },
})
