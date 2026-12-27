// Builds the landing page for GitHub Pages and writes it to /lp at the repository root.
// GitHub Pages serves this repository's root as-is (the app), so the built files are committed.
// The default build (`npm run build`, for Cloudflare Pages or a custom domain) is unaffected.
import { execSync } from 'node:child_process'
import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = '/shiori/lp/'
const SITE_URL = 'https://wineda.github.io/shiori/lp'

const web = resolve(fileURLToPath(import.meta.url), '../..')
const dist = join(web, 'dist')
const out = resolve(web, '../lp')

execSync('npm run build', {
  cwd: web,
  stdio: 'inherit',
  env: { ...process.env, FUMI_BASE: BASE, VITE_SITE_URL: SITE_URL },
})

// GitHub Pages only reads 404.html and robots.txt at the site root, so they do nothing here.
await rm(join(dist, '404.html'))
await rm(join(dist, 'robots.txt'))

// Every browser that runs this page supports woff2; dropping the woff copies halves the committed size.
const assets = join(dist, 'assets')
for (const name of await readdir(assets)) {
  const file = join(assets, name)
  if (name.endsWith('.woff')) await rm(file)
  if (name.endsWith('.css')) {
    const css = await readFile(file, 'utf8')
    await writeFile(file, css.replace(/,\s*url\([^)]*\.woff\)\s*format\(["']?woff["']?\)/g, ''))
  }
}

// The fonts are redistributed under the OFL, which asks for the licence text to travel with them.
for (const pkg of ['@fontsource-variable/newsreader', '@fontsource/shippori-mincho']) {
  await cp(join(web, 'node_modules', pkg, 'LICENSE'), join(assets, `${pkg.split('/')[1]}-LICENSE.txt`))
}

await rm(out, { recursive: true, force: true })
await cp(dist, out, { recursive: true })
console.log(`Wrote ${out}`)
