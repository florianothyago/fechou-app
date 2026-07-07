import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: [
    {
      name: 'node',
      globals: true,
      environment: 'node',
      include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'json', 'html'],
        include: ['src/lib/**/*.ts', 'src/app/api/**/*.ts'],
      },
    },
    {
      name: 'jsdom',
      globals: true,
      environment: 'jsdom',
      environmentOptions: {
        jsdom: { resources: 'usable' },
      },
      include: ['tests/**/*.test.tsx'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'json', 'html'],
        include: ['src/components/**/*.tsx'],
      },
    },
  ],
})