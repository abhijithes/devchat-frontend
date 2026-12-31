import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    restoreMocks: true,
    // Excalidraw is written for bundlers: Node alone can't find some of its files.
    server: { deps: { inline: [/@excalidraw/] } },
    // GitHub's machines are slower than ours.
    testTimeout: 15_000,
    // Invented addresses, so no test can reach the real server. They win over a local .env file.
    env: {
      VITE_API_URL: 'http://api.test/api',
      VITE_SOCKET_URL: 'http://api.test',
      VITE_GOOGLE_CLIENT_ID: '',
      VITE_VAPID_PUBLIC_KEY: '',
    },
  },
})
