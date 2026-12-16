# FUMI web — landing page

> A letter to your tomorrow. A quiet journal from Japan.

React + TypeScript + Vite. English first, with Japanese (`?lang=ja` or the switch in the header).

```bash
cd web
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ (relative paths; works at a root or sub-path)
```

## What this is (and isn't)

- **Landing page only** for now. The app screens (Today, Tonight, Letterbox, Reading, Settings) come in a later step.
- The interactive preview on the page keeps everything in React state. Nothing is stored or sent anywhere.
- The AI reading shown is a **written sample**, labelled as such. Pricing is a **proposal**; no payment is implemented.

## Structure

| Path | Role |
|---|---|
| `src/styles/tokens.css` | Design tokens (colour, type, space, motion) as CSS variables |
| `src/i18n/` | `en.ts` (source of truth, typed) and `ja.ts` (written natively, not translated literally) |
| `src/components/letter/` | Mizuhiki cord, folded letter, untying (`LetterOpening`) and tying (`SealingLetter`) |
| `src/components/whisper/` | One-line composer and the day's lines |
| `src/pages/landing/` | Landing page + interactive preview |

## Motion & accessibility

- Untying ≈ 1.3 s, tying ≈ 1.4 s; any tap skips to the end state.
- `prefers-reduced-motion: reduce` swaps every animation for an instant state change.
- Semantic landmarks, skip links, visible focus, 44px targets, text-only navigation.

## PWA

`public/manifest.webmanifest` and icons are in place. A service worker is intentionally not registered yet; add one (e.g. `vite-plugin-pwa`) together with the app screens.

## Fonts

Self-hosted via Fontsource (OFL): Newsreader (Latin display/letters), Shippori Mincho (Japanese). UI uses the system sans.
