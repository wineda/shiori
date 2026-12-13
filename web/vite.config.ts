import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base so the page works at a domain root or under a sub-path.
export default defineConfig({
  base: './',
  plugins: [react()],
})
