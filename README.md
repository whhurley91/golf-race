# Golf race (working title)

A side-view golf race for phones. `npm install`, then `npm run dev` to play, `npm test` for tests, `npm run build` for one self-contained page in `dist/`.
Design and plan: `docs/superpowers/`.

## Android
Every push to `main` builds a test app: GitHub > Actions > Android > latest run > `orchard-run-android`. After changing the game locally, `npm run build && npx cap sync android` copies it into the `android/` project.

## iPhone
The Safari check runs on every push and plays the built game in Safari's engine. Actions > iPhone > Run workflow builds the app on a cloud Mac and opens it in an iPhone simulator. It runs by itself only when `ios/` changes, and fails without testing anything when GitHub has no Mac free. Installing on a real iPhone needs signing with an Apple Developer account, which isn't set up yet.

## Home Screen version
The web version can be added to a phone's Home Screen. Pushing to `main` publishes it with GitHub Pages, but only while the repository is public and Settings > Pages > Source is "GitHub Actions".
