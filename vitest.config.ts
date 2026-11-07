import path from 'path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    setupFiles: ['./tests/setup-env.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: ['src/**/*.d.ts', 'src/**/__tests__/**', 'src/**/*.test.*'],
    },
    projects: [
      {
        extends:true,
        test:{name:'postgres',globals:true,environment:'node',include:['tests/integration/**/*.test.ts'],fileParallelism:false,maxWorkers:1},
      },
      {
        extends: true,
        test: {
          name: 'node',
          globals: true,
          environment: 'node',
          include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
          exclude:['tests/integration/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'jsdom',
          globals: true,
          environment: 'jsdom',
          environmentOptions: {
            jsdom: { resources: 'usable' },
          },
          include: ['tests/**/*.test.tsx', 'src/**/*.test.tsx'],
        },
      },
    ],
  },
})
