# Hangman

Daily word, solo categories, and family pass-and-play secret words — in
the browser, no account, plays offline once installed.

- **Solo:** Animals, Food, Places, Sports, Nature, School; Easy/Medium/
  Hard by word length; 6, 8, or 10 misses.
- **Daily:** one date-seeded word a day, same for everyone, with streak.
- **2 Players:** setter hides a secret word or phrase, passes the device.
- Hint letters, friendly drawing, streaks and stats on-device.
- Installable PWA: Android Install app; iPhone/iPad Safari Share → Add
  to Home Screen.

Client-only zero-build vanilla HTML/CSS/ES modules. See `SPEC.md`.

## Develop

```sh
npm test        # engine + PWA tests
npm run check   # syntax
python3 -m http.server 8000
```

## Deploy

GitHub Pages from `main`/root at https://718labs.github.io/hangman/.
Bump the shared `?v=` asset version (index.html, app.js pwa import,
sw.js cache) on any CSS/JS change.
