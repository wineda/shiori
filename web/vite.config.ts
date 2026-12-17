import react from '@vitejs/plugin-react'
import { copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// Set FUMI_BASE (e.g. "/fumi/") when hosting under a sub-path.
export default defineConfig({
  base: process.env.FUMI_BASE ?? '/',
  plugins: [
    react(),
    {
      // SPA fallback for static hosts such as GitHub Pages.
      name: 'spa-404',
      apply: 'build',
      async closeBundle() {
        await copyFile(resolve('dist/index.html'), resolve('dist/404.html'))
      },
    },
  ],
})
