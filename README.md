# Echo Pond

[Play Echo Pond online](https://vkcrystalgem.github.io/echo-pond/)

A short dual N-back game for mobile and desktop browsers. Follow a lotus around the pond and remember the letters you hear. The game combines spatial and verbal working-memory practice. Scores measure performance in the game.

![The illustrated pond at twilight, with a lotus at the center of a nine-square board](docs/game.webp)

## Play

1. Start at **1-Back**. During the warm-up, remember where the lotus appears and which letter you hear.
2. On the next round, tap **Position** if the square repeats. Tap **Sound** if the letter repeats. Tap both for a double match, or wait if neither matches.
3. Use **+** or **−** below the board to choose any level from **1-Back** to **12-Back**. At 12-Back, memorize the first 12 pairs during warm-up. Compare pair 13 with pair 1, pair 14 with pair 2, and so on. Warm-up pairs are separate from the scored rounds.
4. Respond before the timer bar runs out. A check marks a correct response. A red button marks a wrong tap. Each button accepts one response per round.

On a keyboard, press **A** for position, **L** for the letter and **Esc** to pause. Leaving the tab pauses the session. Resuming repeats the current cue and preserves any answers already given. Ending early discards the session.

Use **Settings** to test the spoken letters, add captions, or turn sound off for a silent game. Silent mode displays each letter and changes the Sound button to **Letter**. If audio cannot start, the game switches to visible letters. Choose 10, 20 or 30 scored rounds, with 2, 3 or 4 seconds per round.

## Scores and progress

Each channel has matches in 30% of scored rounds. Both match in 10% of rounds. The generator shuffles these opportunities before choosing squares and letters.

- The score is **100 × hits ÷ (hits + misses + wrong taps)**, rounded to a whole percent. The overall score pools the two channels. Skipping everything earns zero.
- Adaptive difficulty moves you up at 80% or higher and down below 50%, within 1-Back to 12-Back. When you qualify to move up, choose **Level up** or **Replay** on the results screen. Replay starts a fresh session at the same level and keeps adaptive difficulty on. To stay at a fixed level, turn off adaptive difficulty in **Settings**.
- **Progress** shows completion time, settings, score and a breakdown for every session. Tap a row to see the details.
- The chart shows up to 10 recent sessions with the same level, pace and letter display. After four comparable sessions, it compares the last two to five with the preceding group of equal size. A change of at least five percentage points marks improvement or decline. Smaller changes are labeled steady. Scores are independent of the number of rounds selected, although shorter sessions have fewer attempts.

History and preferences stay in local storage in this browser on this device. No sign-in, analytics or backend is required. Clearing site data removes this history. Use **Export CSV** to save a copy. The interface shows local time and the CSV includes UTC timestamps.

## Run from source

Use Node.js 22.18 or later and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To try it on a phone on the same trusted network, run `npm run dev -- --host 0.0.0.0` and open the network URL on the phone.

## Build and install

```sh
npm run build
npm run preview
```

Serve the contents of `dist/` on an HTTPS static host. The production build includes an installable web manifest and a service worker. After the initial online load finishes caching, reopen the game offline on the same device. Use **Add to Home Screen** in iOS Safari or **Install app** in a compatible Android browser. Updates install in the background. Refresh after a session to pick up new recordings. Each tap of **Test sound** in Settings plays the next letter.

For a single HTML file with the artwork, fonts and recordings embedded, run `npm run portable`. Open `echo-pond.html` directly in a browser that supports local scripts. Browser policies vary for local files, especially for persistence. For reliable long-term history on mobile, keep using the same HTTPS address.

## Publish to GitHub Pages

1. Publish a GitHub release or run [Queue Echo Pond for GitHub Pages](https://github.com/vkcrystalgem/echo-pond/actions/workflows/publish-pages.yml) on a branch or tag. Wait for the tests, build and asset checks to pass.
2. Run [Publish Echo Pond to GitHub Pages](https://github.com/vkcrystalgem/vkcrystalgem.github.io/actions/workflows/publish-echo-pond.yml) on `master` in the personal site repository. It builds the latest successful request and publishes only the `echo-pond/` directory. Normal pushes to `main` leave the site unchanged.

The publisher verifies the [live version](https://vkcrystalgem.github.io/echo-pond/version.json) against the source commit. Both workflows use their own built-in GitHub tokens.

## Test

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

The browser tests use system Chromium on Linux when available. In that case, the browser installation step is optional. The suite builds and serves the production app, plays through a mobile session, checks saved progress and CSV export, reloads offline, and exercises help, keyboard input, audio fallback and pause behavior.

## Implementation

React and TypeScript power the interface. The sequence and scoring rules are in `src/engine.ts`, storage and comparisons in `src/history.ts`, and timed play in `src/Game.tsx`. Vite bundles the app. The postbuild step generates a cache specific to this build and includes dependency licenses in `dist/notices.txt`.

The backgrounds and lotus were made for Echo Pond with OpenAI image generation. OpenAI Sound generated the English letter recordings. The app uses Lora and Nunito Sans from Fontsource, and Lucide icons. All game assets are served locally.
