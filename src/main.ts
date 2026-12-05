import "./style.css";
import { Sound } from "./audio";
import { COLORS, GAME_TITLE } from "./config";
import { Game } from "./game";
import { setupInput } from "./input";
import { Maze } from "./maze";
import { MAZES } from "./mazes";
import { Renderer } from "./renderer";
import { loadBest, loadMuted, saveBest, saveMuted } from "./storage";
import { haptic, initTelegram, onAppHidden, setCloseConfirmation } from "./telegram";

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id} in index.html`);
  return node as T;
}

const stage = el("stage");
const canvas = el<HTMLCanvasElement>("game");
const overlay = el("overlay");
const scoreEl = el("score");
const bestEl = el("best");
const levelEl = el("level");
const livesEl = el("lives");
const pauseBtn = el<HTMLButtonElement>("btn-pause");
const soundBtn = el<HTMLButtonElement>("btn-sound");

if (import.meta.env.DEV) {
  for (const def of MAZES) {
    const problems = new Maze(def).problems();
    if (problems.length) console.warn(`Maze "${def.name}":\n  ${problems.join("\n  ")}`);
  }
}

initTelegram(COLORS.bg);

const game = new Game(loadBest());
const renderer = new Renderer(canvas);
const sound = new Sound(loadMuted());
// Handy for poking at the game from the browser console while developing.
if (import.meta.env.DEV) Object.assign(window, { game });

game.onEvent = (event) => {
  switch (event) {
    case "start": sound.start(); break;
    case "bit": sound.bit(); break;
    case "core": sound.core(); haptic("medium"); break;
    case "enemy": sound.enemy(game.chain); haptic("heavy"); break;
    case "bonus": sound.bonus(); haptic("light"); break;
    case "extra-life": sound.extraLife(); haptic("success"); break;
    case "death": sound.death(); haptic("error"); break;
    case "clear": sound.clear(); haptic("success"); break;
    case "gameover": saveBest(game.best); break;
  }
};

// ---------------------------------------------------------------- controls

const inRound = () => game.state !== "title" && game.state !== "gameover";

function confirm(): void {
  sound.unlock();
  if (game.state === "title" || game.state === "gameover") game.newGame();
  else if (game.paused) game.paused = false;
}

function togglePause(): void {
  if (!inRound()) return;
  game.paused = !game.paused;
  if (game.paused) saveBest(game.best);
}

function toggleMute(): void {
  sound.unlock();
  sound.setMuted(!sound.muted);
  saveMuted(sound.muted);
  renderSoundButton();
}

overlay.addEventListener("click", confirm);
pauseBtn.addEventListener("click", togglePause);
soundBtn.addEventListener("click", toggleMute);
setupInput(stage, {
  dir: (d) => {
    if (inRound() && !game.paused) game.player.want = d;
  },
  pause: togglePause,
  mute: toggleMute,
  confirm,
});

function pauseForBackground(): void {
  if (inRound()) game.paused = true;
  saveBest(game.best);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseForBackground();
});
onAppHidden(pauseForBackground); // Telegram: app minimized or another tab chosen

new ResizeObserver(() => {
  const r = stage.getBoundingClientRect();
  renderer.setAvailableSize(r.width - 8, r.height - 8);
}).observe(stage);

// ---------------------------------------------------------------- HUD and menus

const ICONS = {
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
};

function renderSoundButton(): void {
  soundBtn.innerHTML = sound.muted ? ICONS.soundOff : ICONS.soundOn;
  soundBtn.setAttribute("aria-label", sound.muted ? "Turn sound on" : "Mute sound");
}

const [titleFirst, ...titleRest] = GAME_TITLE.toUpperCase().split(" ");
const fmt = (n: number) => n.toLocaleString("en-US");

function overlayHtml(key: string): string | null {
  switch (key) {
    case "title":
      return `<div class="panel">
        <div class="logo">${titleFirst}<span>${titleRest.join(" ")}</span></div>
        <p class="tag">Collect every bit. Dodge the glitches.<br>Grab a power core to turn the tables.</p>
        <button class="cta" type="button">PLAY</button>
        <p class="hint">Swipe to steer &middot; Arrow keys or WASD</p>
      </div>`;
    case "gameover":
      return `<div class="panel">
        <div class="big">GAME OVER</div>
        <div class="final">SCORE <b>${fmt(game.score)}</b></div>
        ${game.newBest ? '<div class="record">NEW BEST!</div>' : ""}
        <button class="cta" type="button">PLAY AGAIN</button>
      </div>`;
    case "paused":
      return `<div class="panel">
        <div class="big">PAUSED</div>
        <button class="cta" type="button">RESUME</button>
      </div>`;
    default:
      return null;
  }
}

const shown = { score: -1, best: -1, level: -1, lives: -1, overlay: "" };

function syncUi(): void {
  if (game.score !== shown.score) scoreEl.textContent = fmt((shown.score = game.score));
  if (game.best !== shown.best) bestEl.textContent = fmt((shown.best = game.best));
  if (game.level !== shown.level) levelEl.textContent = String((shown.level = game.level));
  if (game.lives !== shown.lives) {
    shown.lives = game.lives;
    livesEl.replaceChildren(
      ...Array.from({ length: Math.min(game.lives, 6) }, () => {
        const life = document.createElement("div");
        life.className = "life";
        return life;
      }),
    );
    livesEl.setAttribute("aria-label", `${game.lives} lives`);
  }

  const key = game.paused ? "paused" : game.state;
  if (key !== shown.overlay) {
    shown.overlay = key;
    const html = overlayHtml(key);
    overlay.hidden = html === null;
    if (html !== null) overlay.innerHTML = html;
    pauseBtn.innerHTML = game.paused ? ICONS.play : ICONS.pause;
    pauseBtn.setAttribute("aria-label", game.paused ? "Resume" : "Pause");
    pauseBtn.disabled = !inRound();
    setCloseConfirmation(inRound());
  }
}

// ---------------------------------------------------------------- main loop

const STEP = 1 / 120; // fixed simulation step: same speed on every device
let acc = 0;
let last = performance.now();

function frame(now: number): void {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    game.update(STEP);
    acc -= STEP;
  }
  renderer.draw(game, now / 1000);
  syncUi();
  requestAnimationFrame(frame);
}

document.title = GAME_TITLE;
renderSoundButton();
requestAnimationFrame(frame);
