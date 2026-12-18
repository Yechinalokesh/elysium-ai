import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// base './' lets the built site work from any GitHub Pages sub-path
// (https://<user>.github.io/<repo>/) without extra configuration.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
