# Circuit Chase

An original neon maze-chase arcade game, built mobile-first to become a Telegram Mini App.

You play **Volt**, a small maintenance bot. Collect every bit in the circuit-board maze, dodge the
four **glitches**, and grab a power core to make them vulnerable for a few seconds.

| Glitch | Color | Behavior |
| --- | --- | --- |
| Hunter | red | Goes straight for you |
| Ambusher | amber | Aims 4 tiles ahead of where you're heading |
| Tracker | violet | Follows your trail, a few steps behind |
| Patroller | magenta | Guards its corner, attacks only when you come close |

Enemies alternate between *scatter* (each heads for its own corner) and *chase*, and turn around
whenever the mode switches. They slow down in the side tunnels, so tunnels are a good escape route.

**Next steps:** see [ROADMAP.md](ROADMAP.md). **Working with an AI assistant:** have it read
[AGENTS.md](AGENTS.md) first.

## Run it

Requires Node.js 20 or newer.

```powershell
npm install
```

```powershell
npm run dev
```

Open the `Local` URL in your browser. To try it on your phone, connect to the same Wi-Fi and open
the `Network` URL that the command prints.

**Controls:** swipe (or drag with the mouse) to steer, or use the arrow keys / WASD.
`P` or `Esc` pauses, `M` mutes. You can swipe before reaching a junction and the turn is taken
when you get there.

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks and builds the static site into `dist/` |
| `npm run preview` | Serves the built `dist/` folder |
| `npm run typecheck` | Type-checks only |

## Project layout

```
index.html        Page shell: HUD, canvas, menus
src/
  main.ts         Wires everything together; main loop, HUD and menus
  config.ts       Every tunable number: speeds, timings, points, colors
  mazes.ts        Maze layouts (plain text)
  maze.ts         Maze parsing, walls, items, tunnels, path-finding home
  game.ts         Game rules and state machine (no drawing or sound)
  player.ts       Player movement, turn buffering, late-turn grace
  enemy.ts        Enemy states and targeting behavior
  mover.ts        Shared grid movement
  renderer.ts     All canvas drawing
  input.ts        Keyboard and swipe input
  audio.ts        Synthesized sound effects (no audio files)
  telegram.ts     Optional Telegram Mini App bridge (inactive in a normal browser)
  storage.ts      Best score and mute setting (localStorage)
  style.css       Layout and menus
tools/promo.*     Draws the BotFather artwork (cover photo, bot picture)
promo/            The generated artwork
docs/             Telegram setup guide
.github/          Auto-deploy to GitHub Pages
```

## Add or change a maze

Edit `src/mazes.ts`. Levels cycle through the list.

```
#  wall          .  bit          o  power core
P  player start  S  enemy spawn  (space) empty floor
```

An open tile on the left or right edge makes a wrap-around tunnel. Every row must be the same width.
While `npm run dev` is running, the browser console warns about dead ends or unreachable tiles.

## Tune the difficulty

Everything lives in `src/config.ts`. `levelTuning()` sets speeds, fright time and the scatter/chase
schedule per level. Speeds are in tiles per second.

## Rename the game

Change `GAME_TITLE` in `src/config.ts` and the `<title>` in `index.html`.

## Put it on Telegram

Follow **[docs/telegram-setup.md](docs/telegram-setup.md)**. It covers publishing to GitHub Pages
(auto-deploys on every push via `.github/workflows/deploy.yml`), creating the bot and Mini App in
@BotFather, and testing inside Telegram.

The artwork BotFather asks for is in `promo/`. Regenerate it from `tools/promo.html` if you change
the look.

`src/telegram.ts` handles the in-game side. Outside Telegram it does nothing.
