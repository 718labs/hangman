# Hangman — Spec

718labs game. Client-only, zero-build vanilla HTML/CSS/ES modules.
Live target: https://718labs.github.io/hangman/ (GitHub Pages, `main`/root).

## Product

- Airport family game (Akito, Dec 23, 2026): offline PWA, pass-and-play
  replay value, kid-friendly.
- Style: Five Dice collection tokens (deep slate/emerald/amber, Space
  Grotesk/Inter/JetBrains Mono), mobile-first responsive, modern clean,
  a bit gamey. Mouse/trackpad and touch both work (Pointer Events on
  letter keys; physical keyboard supported).

## Modes

- **Solo:** curated family-safe word lists — Animals, Food, Places,
  Sports, Nature, School (+ Mixed). Difficulty by word length: Easy
  ≤5 letters, Medium 6–8, Hard 9+. Miss limit 6/8/10.
- **Daily:** date-seeded word, same for everyone, difficulty rotates;
  daily streak tracked.
- **2 Players pass-and-play:** setter enters secret word/phrase
  (password field) + optional hint, hide screen ("Pass the device"),
  guesser taps ready. Phrases supported; spaces/apostrophes/hyphens
  pre-revealed.

## Gameplay

- On-screen keyboard (hit/miss coloring) + physical keyboard.
- Friendly original SVG drawing (smiling buddy), parts scale to the
  miss limit; no graphic imagery.
- Hint letter reveals the most frequent hidden letter, counted as
  hints used, not a miss.
- Streak/stats (played, won, win %, streaks, daily streak) and
  solo/daily save-resume in localStorage. Pass-and-play secrets are
  never saved.
- Sounds via Web Audio with mute. Themes: dark, felt, light.
- Rules dialog includes permanent "Install on your phone" section.

## Engine

`src/engine.js` is pure and DOM-free: word lists, difficulty pools,
seeded daily pick, createGame/guess/hintLetter/displayWord.

## PWA

- `manifest.webmanifest`: standalone, start_url/scope ".", theme
  `#0F172A`, icons 192/512 any + 512 maskable.
- `sw.js`: precaches app shell, cache-first static, network-first
  navigation with cache fallback, skipWaiting/clients.claim, old-cache
  cleanup. Offline play after first load.
- `src/pwa.js`: SW registration + install affordance
  (beforeinstallprompt button; iOS Share → Add to Home Screen hint;
  dismissible, remembered, hidden when standalone).

## Asset versioning

CSS/JS entry assets carry shared `?v=YYYYMMDD-<short-sha>`. Bump the
version in `index.html`, the `pwa.js` import in `src/app.js`, and the
`sw.js` CACHE name + SHELL URLs together on any CSS/JS change.

## Tests

`npm test` — engine (word lists, difficulty pools, guess/win/lose,
phrase handling, hint, daily determinism) + PWA wiring.
`npm run check` — syntax.
