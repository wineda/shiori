import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const artifact = process.env.VITE_ARTIFACT === '1'

/** Preview build only: Google Fonts link + a description for search. */
const artifactHead: Plugin = {
  name: 'fumi-artifact-head',
  transformIndexHtml(html) {
    return html.replace(
      '</title>',
      `</title>
    <meta name="claude:search" content="Landing page for FUMI, a quiet journal web service from Japan. Visitors read about a daily ritual of writing a line, sealing a letter to tomorrow tied with a red mizuhiki cord, and opening it the next morning, and can try it in an interactive preview. Editorial stationery look on unbleached paper with serif and Mincho type, English and Japanese." />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Shippori+Mincho:wght@400;500&display=swap" />`,
    )
  },
}

// Relative base so the page works at a domain root or under a sub-path.
export default defineConfig({
  base: './',
  plugins: [react(), ...(artifact ? [artifactHead] : [])],
  build: artifact ? { outDir: 'dist-artifact', assetsInlineLimit: 100000 } : {},
})
