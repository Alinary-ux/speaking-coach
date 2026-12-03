# Speaking Coach

English speaking practice for a product designer: a chat with a colleague persona, voice answers, corrections, error tracker, words for Memoria and level.

Built from the Figma screens "Экраны MVP 3 · тихий стиль" (Sambl UI Kit).

## Structure

- `index.html`, `js/`, `css/`, `icons/`: the app (static site on GitHub Pages, no build step).
  - `css/tokens.css`: all colors (light and dark), spacing, radii and type, named like the Figma variables. Restyle the app here.
  - `css/app.css`: components (Board, Cell, Message, Correction, Composer, Sheet…), tokens only.
  - `icons/`: temporary 24 px icons. Replace a file with your own SVG of the same name; the color comes from tokens.
  - `js/main.js`: screens and navigation; `js/data.js`: data on the phone (localStorage + IndexedDB) and statistics; `js/scenarios.js`: personas and situations.
- `worker/`: Cloudflare Worker. `/transcribe` (Whisper large-v3-turbo on Groq), `/turn` (Claude Haiku plays the colleague and corrects the answer), `/summary` (end-of-chat summary). Keeps API keys off the public site.
- `lab/`: the first recorder prototype (on-phone Whisper), kept for experiments.

## Setup

1. Site: GitHub Pages from `main`, root folder.
2. Worker: Cloudflare Workers Builds from this repo (`cd worker && npm install`, `cd worker && npx wrangler deploy`).
   Secrets: `ANTHROPIC_API_KEY`, `GROQ_API_KEY`, `APP_KEY` (any passphrase).
3. In the app: Профиль → Сервер, paste the worker address and the passphrase (once per browser).
