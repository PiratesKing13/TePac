import { CLEAR_TIME, COLORS, SPAWN_TIME } from "./config";
import { DOWN, DX, DY, NONE, UP, isHorizontal, type Dir } from "./dirs";
import type { Enemy } from "./enemy";
import type { Bonus, Game } from "./game";
import { ITEM_BIT, ITEM_CORE, type Maze } from "./maze";
import type { Player } from "./player";

const FONT = "ui-monospace, 'SF Mono', Menlo, Consolas, 'Roboto Mono', monospace";

/** Draws the game onto a canvas. All positions are in tiles; `s` is the tile size in CSS pixels. */
export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly wallLayer = document.createElement("canvas");
  private readonly flashLayer = document.createElement("canvas");
  private maze: Maze | null = null;
  private dirty = true;
  private availW = 0;
  private availH = 0;
  private dpr = 1;
  private s = 16;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is not supported");
    this.ctx = ctx;
  }

  setAvailableSize(w: number, h: number): void {
    if (w === this.availW && h === this.availH) return;
    this.availW = w;
    this.availH = h;
    this.dirty = true;
  }

  draw(game: Game, time: number): void {
    if (this.availW <= 0 || this.availH <= 0) return;
    if (this.dirty || game.maze !== this.maze) this.layout(game.maze);
    const { ctx, s } = this;
    const maze = game.maze;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const flash = game.state === "clear" && Math.floor((CLEAR_TIME - game.stateTimer) / 0.2) % 2 === 1;
    ctx.drawImage(flash ? this.flashLayer : this.wallLayer, 0, 0, maze.w * s, maze.h * s);

    this.drawItems(maze, time);
    if (game.bonus) this.drawBonus(game.bonus, time);

    const actorsVisible = game.state !== "gameover" && (game.state !== "dying" || !game.shattered);
    if (actorsVisible && game.state !== "clear") {
      for (const e of game.enemies) this.drawEnemy(e, game, time);
    }
    if (actorsVisible) this.drawPlayer(game.player, game, time);

    this.drawParticles(game);
    this.drawPopups(game);
    if (game.state === "ready") this.drawBanner(maze, `LEVEL ${game.level}`, "GET READY");
  }

  // ---------------------------------------------------------------- layout

  private layout(maze: Maze): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    const fit = Math.min(this.availW / maze.w, this.availH / maze.h);
    // Whole device pixels per tile keeps lines crisp.
    this.s = Math.max(4, Math.floor(fit * this.dpr) / this.dpr);
    const cssW = this.s * maze.w;
    const cssH = this.s * maze.h;
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    this.paintWalls(this.wallLayer, maze, maze.def.wallColor, mix(maze.def.wallColor, "#ffffff", 0.65));
    this.paintWalls(this.flashLayer, maze, "#ffffff", "#ffffff");
    this.maze = maze;
    this.dirty = false;
  }

  /** Walls are drawn once per level as glowing circuit traces, then reused every frame. */
  private paintWalls(layer: HTMLCanvasElement, maze: Maze, color: string, hot: string): void {
    layer.width = this.canvas.width;
    layer.height = this.canvas.height;
    const c = layer.getContext("2d");
    if (!c) return;
    const s = this.s;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const bg = c.createRadialGradient(maze.w * s / 2, maze.h * s / 2, s, maze.w * s / 2, maze.h * s / 2, maze.h * s * 0.7);
    bg.addColorStop(0, "#0d1030");
    bg.addColorStop(1, COLORS.bg);
    c.fillStyle = bg;
    c.fillRect(0, 0, maze.w * s, maze.h * s);

    const wall = (x: number, y: number) =>
      x >= 0 && x < maze.w && y >= 0 && y < maze.h && maze.walls[y * maze.w + x] === 1;
    const degree = (x: number, y: number) =>
      +wall(x + 1, y) + +wall(x - 1, y) + +wall(x, y + 1) + +wall(x, y - 1);

    // Solid 2x2 wall areas become "chips".
    c.fillStyle = withAlpha(color, 0.16);
    for (let y = 0; y < maze.h - 1; y++) {
      for (let x = 0; x < maze.w - 1; x++) {
        if (wall(x, y) && wall(x + 1, y) && wall(x, y + 1) && wall(x + 1, y + 1)) {
          c.fillRect((x + 0.5) * s, (y + 0.5) * s, s, s);
        }
      }
    }

    const traces = new Path2D();
    for (let y = 0; y < maze.h; y++) {
      for (let x = 0; x < maze.w; x++) {
        if (!wall(x, y)) continue;
        const cx = (x + 0.5) * s;
        const cy = (y + 0.5) * s;
        if (wall(x + 1, y)) { traces.moveTo(cx, cy); traces.lineTo(cx + s, cy); }
        if (wall(x, y + 1)) { traces.moveTo(cx, cy); traces.lineTo(cx, cy + s); }
        if (degree(x, y) === 0) { traces.moveTo(cx, cy); traces.lineTo(cx + 0.01, cy); }
      }
    }
    c.lineCap = "round";
    c.lineJoin = "round";
    c.shadowColor = color;
    c.shadowBlur = s * 0.7;
    c.strokeStyle = color;
    c.lineWidth = s * 0.24;
    c.stroke(traces);
    c.shadowBlur = 0;
    c.strokeStyle = hot;
    c.lineWidth = s * 0.07;
    c.stroke(traces);

    // Solder pads where a trace ends.
    for (let y = 0; y < maze.h; y++) {
      for (let x = 0; x < maze.w; x++) {
        if (!wall(x, y) || degree(x, y) > 1) continue;
        const cx = (x + 0.5) * s;
        const cy = (y + 0.5) * s;
        c.beginPath();
        c.arc(cx, cy, s * 0.21, 0, Math.PI * 2);
        c.fillStyle = COLORS.bg;
        c.fill();
        c.lineWidth = s * 0.08;
        c.strokeStyle = color;
        c.stroke();
        c.beginPath();
        c.arc(cx, cy, s * 0.06, 0, Math.PI * 2);
        c.fillStyle = hot;
        c.fill();
      }
    }

    // Spawn port marker.
    const p = maze.port;
    c.setLineDash([s * 0.12, s * 0.1]);
    c.lineWidth = s * 0.05;
    c.strokeStyle = withAlpha(color, 0.7);
    c.beginPath();
    c.arc((p.x + 0.5) * s, (p.y + 0.5) * s, s * 0.42, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
  }

  // ---------------------------------------------------------------- items

  private drawItems(maze: Maze, t: number): void {
    const { ctx, s } = this;
    const r = s * 0.1;
    const cores: number[] = [];
    ctx.fillStyle = COLORS.bit;
    ctx.beginPath();
    for (let i = 0; i < maze.items.length; i++) {
      const item = maze.items[i];
      if (item === 0) continue;
      const cx = ((i % maze.w) + 0.5) * s;
      const cy = (((i / maze.w) | 0) + 0.5) * s;
      if (item === ITEM_BIT) {
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
      } else if (item === ITEM_CORE) {
        cores.push(cx, cy);
      }
    }
    ctx.fill();

    const size = s * 0.3 * (1 + Math.sin(t * 5) * 0.12);
    for (let k = 0; k < cores.length; k += 2) {
      ctx.save();
      ctx.shadowColor = COLORS.core;
      ctx.shadowBlur = s * 0.7;
      ctx.strokeStyle = COLORS.core;
      ctx.lineWidth = s * 0.08;
      this.polygon(cores[k], cores[k + 1], size, 6, t * 0.8);
      ctx.stroke();
      ctx.fillStyle = COLORS.core;
      this.polygon(cores[k], cores[k + 1], size * 0.42, 6, -t * 1.2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawBonus(b: Bonus, t: number): void {
    if (b.timer < 2 && Math.floor(t * 8) % 2 === 0) return;
    const { ctx, s } = this;
    const h = s * 0.22;
    const pin = s * 0.1;
    ctx.save();
    ctx.translate((b.x + 0.5) * s, (b.y + 0.5) * s + Math.sin(t * 4) * s * 0.04);
    ctx.strokeStyle = COLORS.bonus;
    ctx.lineWidth = s * 0.06;
    ctx.beginPath();
    for (const k of [-1, 0, 1]) {
      const o = k * h * 0.6;
      ctx.moveTo(-h - pin, o); ctx.lineTo(-h, o);
      ctx.moveTo(h, o); ctx.lineTo(h + pin, o);
      ctx.moveTo(o, -h - pin); ctx.lineTo(o, -h);
      ctx.moveTo(o, h); ctx.lineTo(o, h + pin);
    }
    ctx.stroke();
    ctx.shadowColor = COLORS.bonus;
    ctx.shadowBlur = s * 0.5;
    ctx.fillStyle = "#1b1f3e";
    roundRect(ctx, -h, -h, h * 2, h * 2, s * 0.06);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.bonus;
    ctx.fillRect(-h * 0.4, -h * 0.4, h * 0.8, h * 0.8);
    ctx.restore();
  }

  // ---------------------------------------------------------------- player

  private drawPlayer(p: Player, game: Game, t: number): void {
    if (game.state === "dying" && Math.floor(t * 18) % 2 === 0) return; // flicker before shattering
    const s = this.s;
    this.wrapped(p.x, game.maze.w, (x) => drawVolt(this.ctx, (x + 0.5) * s, (p.y + 0.5) * s, s, p, t));
  }

  // ---------------------------------------------------------------- enemies

  private drawEnemy(e: Enemy, game: Game, t: number): void {
    if (e.state === "waiting") return;
    this.wrapped(e.x, game.maze.w, (x) => this.paintEnemy(x, e.y, e, game, t));
  }

  /** "Glitches": spinning spiky viruses that flicker with RGB noise. */
  private paintEnemy(x: number, y: number, e: Enemy, game: Game, t: number): void {
    const { ctx, s } = this;
    const cx = (x + 0.5) * s;
    const cy = (y + 0.5) * s;

    if (e.state === "returning") {
      // A spark flying home with a short tail.
      const d = e.dir === NONE ? UP : e.dir;
      ctx.save();
      ctx.fillStyle = e.color;
      for (let i = 3; i >= 1; i--) {
        ctx.globalAlpha = 0.18 * (4 - i);
        ctx.beginPath();
        ctx.arc(cx - DX[d] * i * 0.22 * s, cy - DY[d] * i * 0.22 * s, s * (0.13 - i * 0.02), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.shadowColor = e.color;
      ctx.shadowBlur = s * 0.6;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    let scale = 1;
    let alpha = 1;
    if (e.state === "spawning") {
      const k = 1 - e.timer / SPAWN_TIME;
      scale = 0.3 + 0.7 * k;
      alpha = Math.floor(t * 24) % 2 ? 0.35 : 0.9;
    }
    const fright = e.frightened;
    const flashing = fright && game.frightFlashing && Math.floor(t * 8) % 2 === 0;
    const body = fright ? (flashing ? "#ffffff" : COLORS.frightened) : e.color;
    const spin = t * (e.index % 2 ? 1.4 : -1.4) + e.index;
    const wobble = fright ? Math.sin(t * 14 + e.index) * 0.03 : 0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    const glitch = !fright && e.state === "active" && (t + e.index * 0.53) % 2.1 < 0.09;
    if (glitch) {
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(255, 0, 80, 0.55)";
      this.spikes(s * 0.08, spin, 0);
      ctx.fill();
      ctx.fillStyle = "rgba(0, 220, 255, 0.55)";
      this.spikes(-s * 0.08, spin, 0);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }

    this.spikes(0, spin, wobble);
    ctx.shadowColor = body;
    ctx.shadowBlur = s * 0.55;
    if (fright) {
      ctx.fillStyle = withAlpha(body, 0.28);
      ctx.fill();
      ctx.lineWidth = s * 0.07;
      ctx.strokeStyle = body;
      ctx.stroke();
    } else {
      ctx.fillStyle = body;
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    if (fright) {
      // Dizzy face
      ctx.fillStyle = "#ffffff";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * s * 0.11, -s * 0.06, s * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = s * 0.045;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const px = -s * 0.17 + (i * s * 0.34) / 6;
        const py = s * 0.1 + (i % 2 ? -1 : 1) * s * 0.035;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else {
      // Angry eyes that look where the enemy is going
      const d = e.dir === NONE ? DOWN : e.dir;
      for (const side of [-1, 1]) {
        const ex = side * s * 0.13;
        const ey = -s * 0.03;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(ex, ey, s * 0.095, s * 0.105, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#14001c";
        ctx.beginPath();
        ctx.arc(ex + DX[d] * s * 0.04, ey + DY[d] * s * 0.045, s * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#14001c";
      ctx.lineWidth = s * 0.055;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, -s * 0.2);
      ctx.lineTo(-s * 0.06, -s * 0.12);
      ctx.moveTo(s * 0.24, -s * 0.2);
      ctx.lineTo(s * 0.06, -s * 0.12);
      ctx.stroke();
    }
    ctx.restore();
  }

  private spikes(ox: number, rot: number, wobble: number): void {
    const { ctx, s } = this;
    const points = 8;
    const outer = s * (0.46 + wobble);
    const inner = s * (0.33 - wobble);
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? inner : outer;
      const a = rot + (i * Math.PI) / points;
      const px = ox + Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  // ---------------------------------------------------------------- effects

  private drawParticles(game: Game): void {
    const { ctx, s } = this;
    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      const size = p.size * s;
      ctx.fillRect((p.x + 0.5) * s - size / 2, (p.y + 0.5) * s - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  private drawPopups(game: Game): void {
    if (game.popups.length === 0) return;
    const { ctx, s } = this;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(s * 0.6)}px ${FONT}`;
    for (const p of game.popups) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = s * 0.4;
      ctx.fillText(p.text, (p.x + 0.5) * s, (p.y + 0.5) * s);
    }
    ctx.restore();
  }

  private drawBanner(maze: Maze, small: string, big: string): void {
    const { ctx, s } = this;
    const cx = (maze.w * s) / 2;
    const cy = (maze.playerStart.y - 2 + 0.5) * s;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(s * 0.95)}px ${FONT}`;
    const width = ctx.measureText(big).width + s * 1.2;
    ctx.fillStyle = "rgba(7, 8, 22, 0.88)";
    roundRect(ctx, cx - width / 2, cy - s * 1.25, width, s * 2.1, s * 0.3);
    ctx.fill();
    ctx.shadowColor = COLORS.core;
    ctx.shadowBlur = s * 0.6;
    ctx.fillStyle = COLORS.core;
    ctx.fillText(big, cx, cy + s * 0.25);
    ctx.shadowBlur = 0;
    ctx.font = `700 ${Math.round(s * 0.5)}px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    ctx.fillText(small, cx, cy - s * 0.65);
    ctx.restore();
  }

  // ---------------------------------------------------------------- helpers

  /** Draws twice near the side edges so actors slide smoothly through tunnels. */
  private wrapped(x: number, w: number, paint: (x: number) => void): void {
    paint(x);
    if (x < 0.5) paint(x + w);
    else if (x > w - 1.5) paint(x - w);
  }

  private polygon(cx: number, cy: number, r: number, sides: number, rot: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i * Math.PI * 2) / sides;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
  }
}

export interface VoltPose {
  facing: Dir;
  moving: boolean;
  walk: number;
}

/** "Volt", the player: a small maintenance bot with one wide eye. `s` is the tile size. */
export function drawVolt(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, p: VoltPose, t: number): void {
  const bounce = p.moving ? Math.abs(Math.sin(p.walk * Math.PI)) : 0;
  const hor = isHorizontal(p.facing);
  const sx = 1 + (hor ? 0.08 : -0.05) * bounce;
  const sy = 1 + (hor ? -0.06 : 0.08) * bounce;
  const idle = p.moving ? 0 : Math.sin(t * 3) * s * 0.025;

  ctx.save();
  ctx.translate(cx, cy + idle);
  ctx.scale(sx, sy);

  // Antenna leans back against the direction of travel.
  const lean = p.moving ? -DX[p.facing] * s * 0.1 : 0;
  ctx.strokeStyle = "#2a9d6f";
  ctx.lineWidth = s * 0.07;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.3);
  ctx.lineTo(lean, -s * 0.5);
  ctx.stroke();
  ctx.fillStyle = Math.floor(t * 2.5) % 2 ? COLORS.core : "#ffffff";
  ctx.beginPath();
  ctx.arc(lean, -s * 0.52, s * 0.075, 0, Math.PI * 2);
  ctx.fill();

  // Wheels
  const roll = p.moving ? Math.sin(p.walk * Math.PI * 2) * s * 0.03 : 0;
  ctx.fillStyle = "#1c6e50";
  ctx.fillRect(-s * 0.27, s * 0.28 + roll, s * 0.17, s * 0.1);
  ctx.fillRect(s * 0.1, s * 0.28 - roll, s * 0.17, s * 0.1);

  // Body
  ctx.shadowColor = COLORS.player;
  ctx.shadowBlur = s * 0.6;
  ctx.fillStyle = COLORS.player;
  roundRect(ctx, -s * 0.36, -s * 0.32, s * 0.72, s * 0.64, s * 0.2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Visor and eye
  ctx.fillStyle = "#0b1a2a";
  roundRect(ctx, -s * 0.27, -s * 0.2, s * 0.54, s * 0.26, s * 0.09);
  ctx.fill();
  const blink = t % 3.4 < 0.12;
  const eh = blink ? s * 0.03 : s * 0.13;
  const ex = DX[p.facing] * s * 0.09;
  const ey = DY[p.facing] * s * 0.03;
  ctx.fillStyle = "#8ffcff";
  ctx.shadowColor = "#8ffcff";
  ctx.shadowBlur = s * 0.3;
  ctx.fillRect(ex - s * 0.075, -s * 0.07 + ey - eh / 2, s * 0.15, eh);
  ctx.restore();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function parseHex(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function withAlpha(hex: string, a: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function mix(a: string, b: string, k: number): string {
  const ca = parseHex(a);
  const cb = parseHex(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}
