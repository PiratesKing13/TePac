# Circuit Chase — Roadmap

_Last updated: 5 December 2026_

Work from top to bottom. Every task says **what** to change, **which files**, and **how you know
it's done**. Tick the box (`- [x]`) when a task is finished and commit this file with it.

If an AI assistant helps you, give it [AGENTS.md](AGENTS.md) and **one task at a time**. See
[Working with an AI assistant](#working-with-an-ai-assistant) at the end.

## Where things stand

| Phase | Status |
| --- | --- |
| 1. Playable prototype | ✅ Done |
| 2. Live on Telegram | 🟡 Code done. Manual steps 2.1–2.6 left (you) |
| 2b. Polish from playtests | ⬜ Not started |
| 3. Bot, leaderboard and cloud save (server) | ⬜ Not started |
| 4. Money (optional) | ⬜ Not started |
| 5. Launch | ⬜ Not started |

Already done:

- The game: 2 mazes, 4 enemy behaviors, scoring, levels, bonus chips, extra life, swipe and
  keyboard controls, synthesized sound, best score saved on the device.
- Telegram bridge (`src/telegram.ts`): full height, no swipe-to-close, "close anyway?" during a
  game, pause when minimized, haptics, header/background colors. Tested with Telegram's real script.
- Auto-deploy to GitHub Pages on every push to `main` (`.github/workflows/deploy.yml`). The build
  step already passes on GitHub; publishing waits for step 2.1.
- BotFather artwork in `promo/`, step-by-step guide in [docs/telegram-setup.md](docs/telegram-setup.md).
- Code on GitHub (public): https://github.com/PiratesKing13/TePac

## Set up on another computer

1. Install **Node.js 20 or newer** (LTS) and **Git**.
2. Get the code and start it:

   ```powershell
   git clone https://github.com/PiratesKing13/TePac.git
   ```
   ```powershell
   cd TePac
   ```
   ```powershell
   npm install
   ```
   ```powershell
   npm run dev
   ```

3. Tell Git who you are (once per computer), using the same name and email as your GitHub account:
   `git config --global user.name "..."` and `git config --global user.email "..."`.
4. Before starting work each day: `git pull`. After finishing a task: commit and push (see the end
   of this file).

---

## Phase 2 — Go live on Telegram (manual, about 20 minutes)

Details for every step: [docs/telegram-setup.md](docs/telegram-setup.md).

- [ ] **2.1 Turn on GitHub Pages.** On GitHub: **Settings → Pages → Source → GitHub Actions**.
  Then **Actions** tab → the failed "Deploy to GitHub Pages" run → **Re-run all jobs**.
  *Done when* https://piratesking13.github.io/TePac/ shows the game (today it returns "not found").
- [ ] **2.2 Create the bot.** @BotFather → `/newbot`. Save the token in a password manager.
  Never put it in code, in Git, or in an AI chat.
- [ ] **2.3 Create the Mini App.** @BotFather → `/newapp`: photo `promo/cover-640x360.png`,
  GIF `/empty`, URL from 2.1, short name `play`.
  *Done when* `https://t.me/<your_bot>/play` opens the game.
- [ ] **2.4 Add the Play buttons.** `/mybots` → your bot → **Bot Settings** → **Configure Mini App**
  and **Menu Button**, both with the URL from 2.1. Also `/setuserpic` with `promo/avatar-512.png`.
- [ ] **2.5 Phone check** (an iPhone and an Android phone if you can):
  - [ ] Swiping down steers instead of closing the app.
  - [ ] Closing mid-game asks for confirmation.
  - [ ] Minimizing the app pauses the game.
  - [ ] Vibration on power cores.
  - [ ] Sound works after tapping PLAY. The mute button works.
  - [ ] Nothing is hidden behind the notch or the home bar.
- [ ] **2.6 Playtest.** Send the link to 5–10 friends. Write what they say in
  [Playtest notes](#playtest-notes) at the bottom. Those notes drive Phase 2b.

---

## Phase 2b — Polish (small code tasks, good for an AI assistant)

The tasks are independent, so do them in any order. After each one, `npm run build` must pass, and
you should play it with `npm run dev` at phone size (browser dev tools, 375×812).

- [ ] **2b.1 Tune the difficulty.**
  - File: `src/config.ts` (`levelTuning()`). Change numbers only.
  - Aims: a new player can clear level 1; enemies are never faster than the player before level 6;
    level 3 and up feel challenging.
  - *Done when* playtesters agree with those three points.

- [ ] **2b.2 Add a third and a fourth maze.**
  - File: `src/mazes.ts`. Copy an entry and change `name`, `wallColor` and `rows`.
  - Rules: 19 wide × 23 tall; exactly one `P` and one `S`; left-right mirror symmetric; no dead ends;
    tunnels by leaving the first and last tile of the same row open. It must be your own design,
    not copied from another game.
  - *Done when* `npm run dev` prints no `Maze "..."` warning in the browser console and level 3
    shows the new maze. To jump there, type in the console: `game.newGame(); game.level = 3; game["startLevel"]()`.

- [ ] **2b.3 First-time hint.**
  - On the very first game, show "Swipe to move" with a small animated arrow during GET READY.
    Never show it again.
  - Files: `src/storage.ts` (add `loadSeenHint` / `saveSeenHint`, key `seenHint`), `src/main.ts`,
    `src/style.css`.
  - *Done when* the hint shows on the first game and not after a page reload.
    Clearing site data in the browser brings it back.

- [ ] **2b.4 Quit button on the pause screen.**
  - Add a **QUIT** button under RESUME that goes back to the title screen. Save the best score first.
  - Files:
    - `src/game.ts`: add `quitToTitle()`. It sets `paused = false` and `state = "title"`, then
      calls `resetRound()`.
    - `src/main.ts`: today any click on the overlay counts as "confirm". Give the buttons
      `data-action="resume"` / `data-action="quit"` and act on `event.target.closest("[data-action]")`.
  - *Done when* QUIT returns to the title and PLAY then starts a fresh game at level 1.

- [ ] **2b.5 Low-end phone mode.**
  - Glow (`shadowBlur`) is the most expensive drawing. Measure the average frame time during the
    first 3 seconds of play. If it's over 20 ms, turn on low quality (no `shadowBlur` on actors,
    items and text). The walls are pre-drawn once, so they can keep their glow.
  - Files: `src/renderer.ts` (a public `lowQuality` flag; skip setting `shadowBlur` when true),
    `src/main.ts` (the measuring).
  - *Done when* the game runs smoothly on an old Android phone and still looks acceptable with
    `lowQuality = true`.

- [ ] **2b.6 (Optional) Full screen in Telegram.**
  - In `src/telegram.ts`, call `tg.requestFullscreen?.()` inside `attempt("8.0", ...)`, on `ios` and
    `android` only. `src/style.css` already reads Telegram's safe-area variables.
  - *Done when* on a phone with a notch, the score is fully visible and Telegram's close button
    doesn't cover anything.

- [ ] **2b.7 (Optional) Background music.**
  - A quiet original loop made with Web Audio in `src/audio.ts`, with its own on/off setting
    saved in `src/storage.ts`.

---

## Phase 3 — Bot, leaderboard and cloud save (needs a server)

This gives you:
- the bot answering `/start` with a Play button
- a shared leaderboard
- best scores that follow the player to any device
- "challenge a friend" sharing

It's the first phase that uses the bot token, so it needs a server. **The token must never be in
the game's code**, because anyone can read a website's code.

**Stack:** **Cloudflare Workers** (server code) + **D1** (SQLite database) + **Hono** (small router).
The free tier is enough and there's no server to maintain. Put it in a new `server/` folder in this
repository with its own `package.json`.

> Check that `*.workers.dev` addresses open for your players. If they don't, attach your own domain
> to the Worker in the Cloudflare dashboard.

### 3.1 Create the server project

- [ ] Create a free Cloudflare account, then in this repository:
  `npm create cloudflare@latest server` → choose a "Hello World" Worker in TypeScript. Don't deploy
  yet.
- [ ] `cd server`, then `npm install hono`, then `npx wrangler login`.
- [ ] Create the database: `npx wrangler d1 create circuit-chase`. Copy the block it prints into
  `server/wrangler.jsonc`, with binding name `DB`.
- [ ] Local secrets go in `server/.dev.vars` (already ignored by Git), one per line, e.g.
  `BOT_TOKEN=123:abc`.
- [ ] Deployed secrets: `npx wrangler secret put BOT_TOKEN`.
- *Done when* `npx wrangler dev` answers locally and `npx wrangler deploy` prints a public URL.

### 3.2 Database tables

- [ ] `npx wrangler d1 migrations create circuit-chase init`, and put this in the new file:

  ```sql
  CREATE TABLE players (
    id INTEGER PRIMARY KEY,               -- Telegram user id
    first_name TEXT NOT NULL,
    username TEXT,
    best_score INTEGER NOT NULL DEFAULT 0,
    best_level INTEGER NOT NULL DEFAULT 1,
    invited_by INTEGER,                   -- Telegram id of the friend who shared the link
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL REFERENCES players(id),
    score INTEGER NOT NULL,
    level INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX players_by_best ON players(best_score DESC);
  ```

- [ ] Apply it locally and online: `npx wrangler d1 migrations apply circuit-chase --local`, then
  the same with `--remote`.

### 3.3 Check who the player is (the most important security step)

Telegram gives the game a signed string, `Telegram.WebApp.initData`. The game sends it with every
request in the header `Authorization: tma <initData>`. The server checks Telegram's signature using
the bot token. Never trust a user id sent any other way.

**How the check works:**
1. Read the string as URL parameters and take out `hash`.
2. Sort the remaining `key=value` pairs by key and join them with `\n`.
3. `secret = HMAC-SHA256(key = "WebAppData", message = bot token)`.
4. The string is genuine if `hex(HMAC-SHA256(key = secret, message = joined pairs))` equals `hash`.
5. Reject it if `auth_date` is older than 24 hours.

A reference version for Workers, `server/src/auth.ts`. It passes a local test (accepts correctly
signed data; rejects tampered, wrongly signed or old data) but hasn't yet seen real Telegram data,
so prove it with the *Done when* check below:

```ts
export interface TgUser { id: number; first_name: string; last_name?: string; username?: string }

const enc = new TextEncoder();

async function hmacSha256(key: BufferSource, data: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

const toHex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Returns the Telegram user if `initData` is genuine and recent, otherwise null. */
export async function verifyInitData(initData: string, botToken: string, maxAgeSeconds = 86_400): Promise<TgUser | null> {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = await hmacSha256(enc.encode("WebAppData"), botToken);
  if (!sameText(toHex(await hmacSha256(secret, dataCheckString)), hash)) return null;
  const authDate = Number(params.get("auth_date"));
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSeconds) return null;
  const user = params.get("user");
  return user ? (JSON.parse(user) as TgUser) : null;
}
```

A maintained library that does the same job: `@telegram-apps/init-data-node`. Read its README for
the Workers/web version.

- *Done when* a request with real `initData` from inside Telegram is accepted, and the same request
  with one character changed is rejected with HTTP 401.

### 3.4 API endpoints (`server/src/index.ts`, with Hono)

| Request | Signed in? | What it does |
| --- | --- | --- |
| `POST /api/score` | yes | Body `{ score, level, durationMs }`. Runs the 3.5 checks, saves the score, updates the player's best, returns `{ best, rank }` |
| `GET /api/leaderboard?limit=20` | no | Top players by best score: `[{ rank, name, score }]`. Show `first_name` only |
| `GET /api/me` | yes | `{ best, rank }` for the current player |

- [ ] On every signed-in request, create or update the player row, because names can change.
- [ ] CORS (Hono's `cors()` middleware): allow only `https://piratesking13.github.io` and
  `http://localhost:5173`.
- [ ] Send JSON errors with proper status codes: 400 bad input, 401 bad signature, 429 too fast.

### 3.5 Basic anti-cheat

Reject a score if any of these is true:
- `score > level × 25000`. One level can't give more: about 2,300 for items, 12,000 for eating
  every enemy after every core, plus 2 bonus chips.
- `durationMs < (level − 1) × 20000`. Clearing a maze takes at least about 30 seconds.
- The same player sent another score less than 10 seconds ago.

This stops casual cheating, not experts. That's fine to start with.

### 3.6 Connect the game to the server

- [ ] `src/config.ts`: `export const API_URL = "https://<your-worker>.workers.dev";`
- [ ] `src/telegram.ts`: export `getInitData(): string` (returns `webApp?.initData ?? ""`) and
  `getStartParam(): string` (returns `webApp.initDataUnsafe.start_param ?? ""`). Add those fields
  to the `TelegramWebApp` interface.
- [ ] New `src/api.ts`: `submitScore()`, `getLeaderboard()`, `getMe()`.
  - Outside Telegram or offline, they quietly return `null`.
  - Use a 5-second timeout (`AbortSignal.timeout(5000)`).
  - The game must never wait on the network.
- [ ] `src/game.ts`: add `runTime`, the seconds spent in the `"playing"` state, reset in `newGame()`.
- [ ] `src/main.ts`:
  - On `"gameover"`, call `submitScore` and show the rank on the game-over screen.
  - The title screen shows the top 5, fetched at start and refreshed after each game.
- *Done when* two different Telegram accounts see each other on the leaderboard.

### 3.7 The bot answers /start

- [ ] Add `POST /bot` to the Worker. Make up a long random string and store it with
  `npx wrangler secret put WEBHOOK_SECRET`.
- [ ] Register the webhook once from your own terminal. Type the token into the prompt; don't paste
  it into a chat or a file:

  ```powershell
  $token = Read-Host "Bot token"
  curl.exe "https://api.telegram.org/bot$token/setWebhook" -d "url=https://<your-worker>.workers.dev/bot" -d "secret_token=<the random string>"
  ```

- [ ] In `/bot`, reject requests whose `X-Telegram-Bot-Api-Secret-Token` header isn't
  `WEBHOOK_SECRET`.
- [ ] On a `/start` message, call `sendMessage` with a short welcome and this button:
  `reply_markup: { inline_keyboard: [[{ text: "▶ Play", web_app: { url: "https://piratesking13.github.io/TePac/" } }]] }`.
- *Done when* sending `/start` to the bot gets a reply whose Play button opens the game.

### 3.8 Best score on every device

- [ ] Inside Telegram, `src/storage.ts` should take the best score from `GET /api/me`, keeping
  localStorage as the offline fallback.
- If you skip the server for this, Telegram's `CloudStorage` also works (Telegram 6.9+):
  `Telegram.WebApp.CloudStorage.setItem("best", "1234")` / `getItem("best", callback)`.

### 3.9 Challenge friends and referrals

- [ ] **Share button** on the game-over screen:
  1. The game calls a new `POST /api/share` (signed in).
  2. The server calls the Bot API method `savePreparedInlineMessage`. Pass the player's `user_id`
     and an `InlineQueryResultArticle` with the text "I scored 12,340 in Circuit Chase. Beat me!"
     and a URL button to `https://t.me/<your_bot>/play?startapp=ref_<their id>`.
  3. The server returns the prepared message's `id`.
  4. The game calls `Telegram.WebApp.shareMessage(id)` (Telegram 8.0+), wrapped in `attempt("8.0", ...)`.
- [ ] **Referrals:** a friend who opens that link starts the game with `start_param = "ref_<id>"`.
  It's inside the signed `initData`, so the server can trust it. When the friend's player row is
  first created, store `invited_by`.
- *Done when* sharing from the game-over screen lets you pick a chat, and your friend's tap opens
  the game with your id recorded as `invited_by`.

---

## Phase 4 — Money (optional, once people enjoy the game)

Telegram requires **Telegram Stars** for digital goods sold inside Mini Apps. Start with cosmetics,
so paying never makes the game unfair.

- [ ] **4.1 Decide what to sell.** Ideas: Volt color skins, one "continue" after game over, extra
  maze packs.
- [ ] **4.2 Invoice.** New `POST /api/invoice` (signed in) calls the Bot API `createInvoiceLink`
  with:
  - `currency: "XTR"`
  - `prices: [{ label, amount }]`, where `amount` is a number of Stars
  - a `payload` with the item and user id

  It returns the link.
- [ ] **4.3 Pay in the game.** `Telegram.WebApp.openInvoice(link, (status) => ...)`. When the status
  is `"paid"`, reload what the player owns.
- [ ] **4.4 Confirm on the server** in the `/bot` webhook:
  - Answer `pre_checkout_query` with `answerPreCheckoutQuery` (`ok: true`) within 10 seconds.
  - On a `successful_payment` message, give the item (new table `purchases`) and store
    `telegram_payment_charge_id`; refunds use `refundStarPayment`.
- [ ] **4.5 Support.** Add `/paysupport` and `/terms` bot commands. Read Telegram's current terms
  for Stars payments first.
- Ads through third-party networks for Mini Apps are possible later. Compare them before choosing.

---

## Phase 5 — Launch

- [ ] **5.1 Test everywhere:** iPhone, an old or cheap Android phone, Telegram Desktop and
  Telegram Web. Use the 2.5 checklist.
- [ ] **5.2 Store listing in BotFather:** description, about text, picture, and the Main Mini App
  with screenshots or a short gameplay video.
- [ ] **5.3 Privacy:** the leaderboard shows first names. Add a `/privacy` bot command saying what
  you store: Telegram id, first name, username, scores. Say how to ask for deletion.
- [ ] **5.4 Simple analytics:** `POST /api/event` for game start, level reached and level at game
  over. Count them in D1, then use the numbers to tune 2b.1 again.
- [ ] **5.5 (Optional) Translations:** first move all on-screen text into one file
  (`src/strings.ts`), then add languages.
- [ ] **5.6 Announce:** post in your channels and groups, and list the bot in Mini App catalogs.

---

## Working with an AI assistant

1. Start every session with: *"Read AGENTS.md and ROADMAP.md. We are doing task 2b.3 only."*
2. One task per session and per commit. Ask it to list the files it will change before it starts.
3. After it's done: run `npm run build` yourself, then play with `npm run dev`.
4. Save and publish the task:

   ```powershell
   git add -A
   ```
   ```powershell
   git commit -m "2b.3 first-time hint"
   ```
   ```powershell
   git push
   ```

   **Pushing to `main` updates the live game within a minute**, so push only what you've played.
   For experiments, work on a branch: `git switch -c try-idea`. Go back with `git switch main`, and
   merge when it works with `git merge try-idea`.
5. Never paste the bot token, Cloudflare tokens or `.dev.vars` contents into an AI chat.
6. If an attempt goes badly, `git restore .` throws away all uncommitted changes. You can't undo
   that, so commit good work first.

## Playtest notes

_Write what testers say here: what was confusing, too hard, too easy, buggy, or fun._
