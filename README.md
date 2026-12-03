# Speaking Coach

English speaking practice for a product designer: tap, speak, tap again.

- **Recording and transcription** run on the phone: Whisper via [transformers.js](https://github.com/huggingface/transformers.js). Audio never leaves the device.
- **Metrics**: speech duration, words per minute, pauses longer than 1 s (from audio energy), filler words.
- **Analysis**: the transcript goes to a small Cloudflare Worker (`worker/`) that asks Claude Haiku for corrections, a better version, a native version, phrases to learn, a CEFR estimate and a follow-up question. The worker keeps the Anthropic API key off the public site.

## Setup

1. Site: GitHub Pages from `main`, root folder.
2. Worker: Cloudflare → Workers & Pages → Import a repository → this repo, root directory `worker`.
   Add secrets `ANTHROPIC_API_KEY` (console.anthropic.com) and `APP_KEY` (any long passphrase).
3. In the app, open "Настройки разбора" and paste the worker URL and the passphrase.
