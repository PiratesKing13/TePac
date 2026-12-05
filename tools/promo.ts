// Draws the BotFather artwork from the real game renderer:
//   cover  640x360  the Mini App photo that /newapp asks for
//   avatar 512x512  the bot's profile picture (Telegram crops it to a circle)
import { COLORS, GAME_TITLE } from "../src/config";
import { DOWN, LEFT, RIGHT, UP } from "../src/dirs";
import { Game } from "../src/game";
import { Renderer, drawVolt, roundRect } from "../src/renderer";

const FONT = "ui-monospace, Consolas, 'SF Mono', Menlo, monospace";
const T = 1.0; // fixed animation time, so every run produces the same image
const TILE = 24;

function drawCover(): HTMLCanvasElement {
  const cover = document.createElement("canvas");
  cover.width = 640;
  cover.height = 360;
  const ctx = cover.getContext("2d")!;

  // A staged moment from level 1: Volt heads right, the Hunter comes the other way.
  const game = new Game(0);
  game.state = "playing";
  const m = game.maze;
  for (const [x, y] of [[1, 13], [2, 13], [3, 13], [4, 13], [1, 14], [1, 15], [1, 16], [1, 17], [2, 17], [3, 17], [4, 17], [5, 17]]) {
    m.take(x, y);
  }
  Object.assign(game.player, { x: 5, y: 13, dir: RIGHT, facing: RIGHT, moving: true, walk: 0.3 });
  const spots = [[11, 13, LEFT], [13, 9, LEFT], [5, 9, DOWN], [13, 19, UP]];
  game.enemies.forEach((e, i) => {
    const [x, y, dir] = spots[i];
    Object.assign(e, { x, y, dir, state: "active" });
  });

  const board = document.createElement("canvas");
  const renderer = new Renderer(board);
  renderer.setAvailableSize(m.w * TILE, m.h * TILE);
  renderer.draw(game, T);

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, 640, 360);
  // Crop the board around the action and place it on the right.
  const k = board.width / (m.w * TILE); // device pixels per CSS pixel
  const [sx, sy, sw, sh] = [29, 156, 350, 360];
  ctx.drawImage(board, sx * k, sy * k, sw * k, sh * k, 290, 0, sw, sh);
  const fade = ctx.createLinearGradient(290, 0, 380, 0);
  fade.addColorStop(0, COLORS.bg);
  fade.addColorStop(1, "rgba(7, 8, 22, 0)");
  ctx.fillStyle = fade;
  ctx.fillRect(290, 0, 90, 360);

  // Title
  const [first, ...rest] = GAME_TITLE.toUpperCase().split(" ");
  ctx.textBaseline = "alphabetic";
  ctx.font = `800 60px ${FONT}`;
  ctx.shadowBlur = 22;
  ctx.shadowColor = "rgba(93, 253, 176, 0.7)";
  ctx.fillStyle = COLORS.player;
  ctx.fillText(first, 36, 112);
  ctx.shadowColor = "rgba(130, 170, 255, 0.6)";
  ctx.fillStyle = COLORS.text;
  ctx.fillText(rest.join(" "), 36, 172);
  ctx.shadowBlur = 0;

  ctx.font = `500 17px ${FONT}`;
  ctx.fillStyle = "#8a94b8";
  ctx.fillText("Collect every bit.", 38, 218);
  ctx.fillText("Dodge the glitches.", 38, 242);

  // "Play" pill
  ctx.shadowColor = "rgba(93, 253, 176, 0.5)";
  ctx.shadowBlur = 20;
  ctx.fillStyle = COLORS.player;
  roundRect(ctx, 36, 278, 168, 48, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#04110b";
  ctx.beginPath();
  ctx.moveTo(62, 291);
  ctx.lineTo(62, 313);
  ctx.lineTo(80, 302);
  ctx.closePath();
  ctx.fill();
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText("PLAY", 94, 310);
  return cover;
}

function drawAvatar(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const bg = ctx.createRadialGradient(256, 256, 30, 256, 256, 330);
  bg.addColorStop(0, "#151b47");
  bg.addColorStop(1, COLORS.bg);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // A frame of circuit traces with solder pads, like the maze walls.
  const traces: Array<[number, number, number, number]> = [
    [100, 150, 100, 362], [412, 150, 412, 362], [156, 438, 356, 438],
  ];
  ctx.lineCap = "round";
  ctx.strokeStyle = "#2f86ff";
  ctx.shadowColor = "#2f86ff";
  ctx.shadowBlur = 24;
  ctx.lineWidth = 12;
  for (const [x1, y1, x2, y2] of traces) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  for (const [x1, y1, x2, y2] of traces) {
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.bg;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  // A few bits
  ctx.fillStyle = COLORS.bit;
  for (const [x, y] of [[156, 400], [206, 400], [306, 400], [356, 400]]) {
    ctx.beginPath();
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 7);
    ctx.lineTo(x - 7, y);
    ctx.closePath();
    ctx.fill();
  }

  drawVolt(ctx, 256, 262, 300, { facing: DOWN, moving: false, walk: 0 }, T);
  return c;
}

const view = new URLSearchParams(location.search).get("view");
if (view === "cover") {
  document.body.append(drawCover());
} else if (view === "avatar") {
  document.body.append(drawAvatar());
} else {
  const gallery = document.createElement("div");
  gallery.className = "gallery";
  const add = (canvas: HTMLCanvasElement, name: string, label: string, round = false) => {
    const fig = document.createElement("figure");
    if (round) canvas.classList.add("round");
    const link = document.createElement("a");
    link.textContent = "Download PNG";
    link.download = name;
    link.href = canvas.toDataURL("image/png");
    const cap = document.createElement("figcaption");
    cap.append(label, link);
    fig.append(canvas, cap);
    gallery.append(fig);
  };
  add(drawCover(), "cover-640x360.png", "Mini App photo (640x360)");
  add(drawAvatar(), "avatar-512.png", "Bot picture (512x512, shown as a circle)", true);
  document.body.append(gallery);
}
