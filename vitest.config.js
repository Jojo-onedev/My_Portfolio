import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/mocks.jsx', './src/test/setup.js'],
    include: ['src/**/*.{test,spec}.{js,jsx}', 'api/**/*.test.js'],
    globals: true,
  },
});