# YourFumi web — landing page

> A letter to your tomorrow. A quiet journal from Japan.

React + TypeScript + Vite. English first, with Japanese (`?lang=ja` or the switch in the header).

```bash
cd web
npm ci
npm run dev      # http://localhost:5173
npm run build    # dist/ (+ 404.html)
```

## What this is (and isn't)

- **The landing page only.** The "Try it" section lets visitors write a line, seal it and untie it on the page. Nothing is stored or sent anywhere; it is gone on reload, and the page says so.
- The app itself is the existing PWA at the repository root (English via PR #94). The React app-screen prototype that came with this LP was dropped on purpose (issue #86) so the app is not built twice.
- AI readings are **written samples**, labelled as such. Pricing is a **proposal**; no payment is implemented.

## Site URL (one place)

`VITE_SITE_URL` in `web/.env` feeds canonical, hreflang and OGP tags in `index.html`.
It is a temporary free subdomain (`https://yourfumi.pages.dev`) until the custom domain is bought; change that one line then.

Set `FUMI_BASE=/sub/path/` when hosting under a sub-path.

## Deploy (GitHub Pages, temporary)

The app at the repository root is already served from `https://wineda.github.io/shiori/`.
The landing page sits next to it at `https://wineda.github.io/shiori/lp/` as committed build output:

```bash
npm run build:pages   # builds with the sub-path and URL above, and replaces ../lp
```

Run it and commit `lp/` whenever `web/` changes. The app's service worker ignores `lp/`.
When moving to Cloudflare Pages or a custom domain, delete `lp/`; the settings below still work as they are.

## Deploy (Cloudflare Pages)

| Setting | Value |
|---|---|
| Root directory | `web` |
| Build command | `npm ci && npm run build` |
| Output directory | `dist` |
| Environment variable | `NODE_VERSION=22` |

## Structure

| Path | Role |
|---|---|
| `src/styles/tokens.css` | Design tokens (colour, type, space, motion) as CSS variables |
| `src/i18n/` | `en.ts` (source of truth, typed) and `ja.ts` (written natively, not translated literally) |
| `src/components/letter/` | Mizuhiki cord, folded letter, untying (`LetterOpening`) and tying (`SealingLetter`) |
| `src/components/whisper/` | One-line composer and the day's lines |
| `src/pages/landing/` | Landing page + interactive preview |
| `public/og.png` | 1200×630 social image |

## Motion & accessibility

- Untying ≈ 1.3 s, tying ≈ 1.4 s; any tap skips to the end state.
- `prefers-reduced-motion: reduce` swaps every animation for an instant state change.
- Semantic landmarks, skip link, visible focus, 44px targets.

## Fonts

Self-hosted via Fontsource (OFL): Newsreader (Latin display/letters), Shippori Mincho (Japanese). UI uses the system sans.
