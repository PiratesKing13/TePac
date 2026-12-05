# Guide for AI assistants (and humans)

**Circuit Chase** is an original neon maze-chase arcade game, made to run as a Telegram Mini App.
It uses Vite, TypeScript and Canvas 2D, with no framework and no runtime dependencies.

- What to build next: [ROADMAP.md](ROADMAP.md). Do **one task at a time** and tick its box when done.
- Telegram setup: [docs/telegram-setup.md](docs/telegram-setup.md).

## Commands

| Command | Use |
| --- | --- |
| `npm install` | Once after cloning |
| `npm run dev` | Dev server at http://localhost:5173 (also on your Wi-Fi for phones) |
| `npm run build` | Type-check and build to `dist/`. **Must pass before every commit** |
| `npm run typecheck` | Type-check only |

Pushing to `main` automatically publishes the live game (`.github/workflows/deploy.yml`).
Only push code that builds and has been played.

## Code map

| File | Responsibility |
| --- | --- |
| `src/main.ts` | Wiring: main loop, HUD, menus (DOM), input → game, game events → sound/haptics |
| `src/config.ts` | **Every tunable number**: speeds, timings, points, colors, per-level tuning |
| `src/game.ts` | Rules and state machine. No DOM, canvas or audio here |
| `src/player.ts` | Player movement, turn buffering, late-turn grace |
| `src/enemy.ts` | Enemy states and how each kind picks its target |
| `src/mover.ts` | Shared grid movement for player and enemies |
| `src/maze.ts` / `src/mazes.ts` | Maze parsing and helpers / the maze layouts as text |
| `src/renderer.ts` | All canvas drawing. Walls are pre-drawn once per level |
| `src/input.ts` | Keyboard and swipe |
| `src/audio.ts` | Synthesized sound effects (Web Audio, no files) |
| `src/telegram.ts` | The **only** file that talks to `window.Telegram` |
| `src/storage.ts` | Saved settings and best score (localStorage) |
| `tools/promo.*` | Draws the BotFather artwork into `promo/` |

## How the game works

- **Loop** (`main.ts`): fixed steps of 1/120 s call `game.update(dt)`, then each frame calls
  `renderer.draw(game, time)` and `syncUi()`.
- **Coordinates are in tiles.** Tile centers are whole numbers. A mover travels in a straight line
  between centers and only picks a new direction exactly at a center; `Mover.move` snaps onto
  centers. If you place a mover yourself, use whole-number tile coordinates.
- **Game states:** `title → ready → playing → dying → ready` (or `gameover` when out of lives), and
  `playing → clear → ready` (next level). `paused` is a separate flag.
- **Enemy states:** `waiting → spawning → active → returning` (eaten; flies back as a spark)
  `→ spawning`. While active, an enemy is in scatter or chase mode, and can be frightened.
- **Events:** the game calls `game.onEvent("bit" | "core" | ...)`. `main.ts` turns those into
  sounds and haptics. Game logic never plays sound or touches the page.
- **Telegram:** `telegram.ts` loads Telegram's script only inside Telegram. Every feature is wrapped
  in `attempt("<min version>", ...)`. The game must keep working in a plain browser.

## Rules

1. **Keep the layers separate.**
   - Rules: `game`, `player`, `enemy`, `maze`, `mover`
   - Drawing: `renderer`
   - Page and wiring: `main`
   - Platform: `telegram`, `storage`, `audio`
2. **Numbers you might tune go in `src/config.ts`**, not inline.
3. **Keep it original.** No names, characters, maze layouts, sounds or art from Pac-Man or any other
   game, and don't put "Pac" in the game's name or store listing.
4. **No secrets in the game or in Git.** The game code is public. The bot token lives only on the
   server: `npx wrangler secret put` for the deployed server, `server/.dev.vars` for local
   testing (ignored by Git).
5. **TypeScript strict.** Don't use `enum`, `namespace` or constructor parameter properties. Avoid
   `any`.
6. **No new runtime libraries in the game** without a strong reason. The whole game is about 12 KB
   gzipped, and that keeps the Mini App opening instantly.
7. **Mobile first:**
   - Check at 375×812 in the browser's device mode.
   - Buttons at least 40 px.
   - Nothing that needs hover.
8. **Do one roadmap task at a time.** Change only the files that task needs.

## Checking your work

1. `npm run build` passes.
2. `npm run dev`, open the page. The browser console should show no errors and no `Maze "..."`
   warnings.
3. Play it at phone size. Swipe with the mouse (drag) or use the arrow keys.

**Shortcuts in the browser console** (development only; `window.game` is the running game):

```js
// Run the game N seconds instantly
const step = (s) => { for (let i = 0; i < s * 120; i++) game.update(1 / 120); };
game.newGame(); game.state = "playing"; step(5);

game.newGame(); game.level = 3; game["startLevel"]();   // jump to level 3
game["startFright"]();                                  // make enemies frightened now
game.lives = 1;                                         // reach game over quickly
```

**Testing the Telegram code path in a normal browser:** open
`http://localhost:5173/?tg#tgWebAppData=query_id%3Dtest&tgWebAppVersion=8.0&tgWebAppPlatform=android`.
This needs internet access to load telegram.org's script. Then `Telegram.WebApp` exists and the page
gets the class `in-telegram`. Change the `?tg` part to force a reload; changing only the `#...` part
doesn't reload the page.

## Maze format (`src/mazes.ts`)

```
#  wall          .  bit          o  power core
P  player start  S  enemy spawn  (space) empty floor
```

- Every row the same width (19 is used).
- Exactly one `P` and one `S`.
- No dead ends.
- A row whose first and last tiles are open becomes a wrap-around tunnel.
