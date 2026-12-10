import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Served from https://nightschuy.github.io/flagline/
export default defineConfig({
  base: '/flagline/',
  plugins: [react()],
  test: {
    environment: 'node',
  },
});
