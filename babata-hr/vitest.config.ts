import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        'tests/',
        '**/*.config.ts',
        '**/*.d.ts'
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80
      }
    },
    include: [
      'tests/unit/**/*.test.ts',
      'tests/integration/**/*.test.ts'
    ]
  },
  resolve: {
    alias: {
      '../../../../src': path.resolve(__dirname, 'src'),
      '../../../src': path.resolve(__dirname, 'src'),
      '../../src': path.resolve(__dirname, 'src'),
      '../src': path.resolve(__dirname, 'src'),
      'src': path.resolve(__dirname, 'src')
    },
    extensions: ['.ts', '.js']
  },
  esbuild: {
    target: 'node24'
  }
});
