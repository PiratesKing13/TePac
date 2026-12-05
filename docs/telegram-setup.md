# Put Circuit Chase on Telegram

About 20 minutes. You need a Telegram account and a free GitHub account.

The artwork BotFather asks for is ready in the `promo/` folder:

| File | Used for |
| --- | --- |
| `promo/cover-640x360.png` | The Mini App photo (`/newapp` requires exactly 640x360) |
| `promo/avatar-512.png` | The bot's profile picture (Telegram shows it as a circle) |

---

## 1. Put the game online (GitHub Pages)

Telegram opens Mini Apps from an `https://` address, so the game needs a host. GitHub Pages is
free, and the included workflow (`.github/workflows/deploy.yml`) rebuilds and republishes the game
on every push.

1. On github.com, create a new **public** repository, for example `circuit-chase`. Leave it empty
   (no README). Free accounts can only publish Pages from public repositories.
2. In this project folder, connect it to that repository and upload it, one command at a time
   (replace `YOUR-NAME` with your GitHub username). Git may open a browser window to sign in
   to GitHub the first time.

   ```powershell
   git remote add origin https://github.com/YOUR-NAME/circuit-chase.git
   ```
   ```powershell
   git push -u origin main
   ```

   If you're starting from a copy that isn't a Git repository yet, first run `git init -b main`,
   `git add .` and `git commit -m "Circuit Chase prototype"`.

3. In the repository on GitHub: **Settings → Pages → Build and deployment → Source:
   GitHub Actions**.
4. Open the **Actions** tab. If the first run failed because Pages wasn't switched on yet, open it
   and click **Re-run all jobs**. When it shows a green check, the game is live at:

   `https://YOUR-NAME.github.io/circuit-chase/`

   Open that on your phone to check it works before going further.

From now on, `git push` updates the live game within about a minute.

**Other hosts work too.** Any static host with HTTPS is fine. Run `npm run build`, then either drag
the `dist` folder onto Netlify Drop (app.netlify.com/drop) or run `npx wrangler pages deploy dist`
for Cloudflare Pages.

---

## 2. Create the bot

1. In Telegram, open **@BotFather** and send `/newbot`.
2. Give it a display name (`Circuit Chase`) and a username ending in `bot`
   (for example `CircuitChaseGameBot`).
3. BotFather replies with a **token**. Treat it like a password: don't share it, don't paste it into
   chats, and never put it in the game code or commit it to GitHub. The game doesn't need it yet;
   the leaderboard server in Phase 3 will. If it ever leaks, send `/revoke` to BotFather.
4. Optional but nice:
   - `/setuserpic` → choose the bot → send `promo/avatar-512.png`
   - `/setdescription` → the text people see before they press Start, for example
     *Collect every bit, dodge the glitches. Tap Play to start.*

## 3. Create the Mini App

Send `/newapp` to BotFather, choose your bot, and answer its questions:

| BotFather asks for | Send |
| --- | --- |
| Title | `Circuit Chase` |
| Description | `A neon maze-chase arcade game.` |
| Photo (640x360) | `promo/cover-640x360.png` |
| GIF | `/empty` to skip |
| Web App URL | Your address from step 1, e.g. `https://YOUR-NAME.github.io/circuit-chase/` |
| Short name | `play` |

Your game's link is now `https://t.me/YOUR_BOT/play`. Anyone can open it from a chat.

## 4. Add a Play button to the bot (recommended)

Send `/mybots`, choose your bot, open **Bot Settings**, and set both of these to your game URL.
BotFather's menu wording changes from time to time, so look for these names:

- **Configure Mini App** (the *Main Mini App*): adds an **Open** button to the bot's profile and
  lets Telegram list it in its Apps search.
- **Menu Button**: puts a button next to the message field, titled for example `Play`.

## 5. Check it on your phone

Open `https://t.me/YOUR_BOT/play` and check that:

- Swiping down steers the robot instead of closing the app.
- Trying to close the app mid-game asks for confirmation.
- Minimizing the app pauses the game.
- Your phone vibrates when you grab a power core.
- The top bar matches the game's dark color.

If an update doesn't show up after a push, fully close the Mini App and reopen it; Telegram caches
pages for a while.

---

## Testing inside Telegram before you publish (optional)

To try changes in Telegram without pushing them:

1. Start the dev server: `npm run dev`
2. Give it a temporary HTTPS address with a tunnel, for example
   `cloudflared tunnel --url http://localhost:5173` (Cloudflare's free tool) or `ngrok http 5173`.
3. Create a second Mini App for testing with `/newapp` (short name `dev`) and give it the tunnel
   address, so your public link keeps pointing at the stable site.

**Seeing errors from inside Telegram:**

- *Telegram Desktop:* Settings → Advanced → Experimental settings → **Enable webview inspection**,
  then right-click inside the game and choose **Inspect**.
- *Android:* turn on USB debugging, then in Telegram's Settings scroll to the bottom and press and
  hold the version number twice, choose **Enable WebView Debug**, connect the phone by USB and open
  `chrome://inspect` in Chrome on your computer.
- Other platforms: see "Debug Mode for Mini Apps" in Telegram's Mini Apps documentation
  (core.telegram.org/bots/webapps).

---

## What the game does differently inside Telegram

All of this is in `src/telegram.ts`. Outside Telegram none of it runs, and nothing is loaded from
telegram.org.

- Expands to full height and matches Telegram's header, background and bottom bar to the game.
- Turns off swipe-down-to-close, which would otherwise fire every time you steer down.
- Asks before closing while a game is in progress.
- Pauses when the Mini App is minimized.
- Locks the screen orientation on phones.
- Uses Telegram's haptic feedback for power cores, catches and level clears.

Each feature checks the user's Telegram version first, so older apps simply skip what they don't
support.

## Changing the artwork

With `npm run dev` running, open `http://localhost:5173/tools/promo.html` to see both images with
download buttons. They're drawn by the game's own renderer from `tools/promo.ts`, so they update
when you change colors or the title.
