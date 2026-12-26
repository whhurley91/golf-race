# Golf race (working title)

A side-view golf race for phones. `npm install`, then `npm run dev` to play, `npm test` for tests, `npm run build` for one self-contained page in `dist/`.
Design and plan: `docs/superpowers/`.

## Android
Every push to `main` builds a test app: GitHub > Actions > Android > latest run > `orchard-run-android`. After changing the game locally, `npm run build && npx cap sync android` copies it into the `android/` project.
