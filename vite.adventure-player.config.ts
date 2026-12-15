import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { promptResourceChunkName, promptResourceChunksPlugin } from './scripts/i18n/prompt-resource-chunks.mjs'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  base: './',
  publicDir: false,
  // This portable player has no deployment-specific service configuration.
  envPrefix: [],
  plugins: [react(), promptResourceChunksPlugin()],
  resolve: { alias: { '#project-copy-host': fileURLToPath(new URL('./src/i18n/project-copy-player-host.ts', import.meta.url)) } },
  define: { __STORYFORGE_BUILD_SHA__: JSON.stringify('standalone-player') },
  build: {
    outDir: 'dist-adventure-player',
    rollupOptions: { input: 'adventure-web.html', output: { manualChunks: promptResourceChunkName } },
  },
})
