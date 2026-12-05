import {
  BONUS_DURATION,
  BONUS_POINTS,
  CLEAR_TIME,
  COLLIDE_DIST,
  COLORS,
  DEATH_TIME,
  EAT_FREEZE,
  EXTRA_LIFE_AT,
  FRIGHT_FLASH_TIME,
  POINTS_BIT,
  POINTS_CORE,
  POINTS_ENEMY,
  READY_TIME,
  START_LIVES,
  levelTuning,
  type Tuning,
} from "./config";
import { ENEMY_KINDS, Enemy, type EnemyContext } from "./enemy";
import { ITEM_BIT, ITEM_CORE, Maze } from "./maze";
import { MAZES } from "./mazes";
import { Player } from "./player";

export type GameState = "title" | "ready" | "playing" | "dying" | "clear" | "gameover";
export type GameEvent =
  | "start" | "bit" | "core" | "enemy" | "bonus" | "extra-life" | "death" | "clear" | "gameover";

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; color: string; size: number;
}
export interface Popup { x: number; y: number; text: string; life: number; color: string }
export interface Bonus { x: number; y: number; timer: number; points: number }

/** Game rules and state. Knows nothing about drawing, sound or input. */
export class Game {
  state: GameState = "title";
  paused = false;
  level = 1;
  score = 0;
  best: number;
  newBest = false;
  lives = START_LIVES;
  maze: Maze;
  tuning: Tuning = levelTuning(1);
  readonly player = new Player();
  readonly enemies = ENEMY_KINDS.map((kind, i) => new Enemy(kind, i));

  stateTimer = 0;
  shattered = false;
  freeze = 0;
  modeIndex = 0;
  modeTimer = 0;
  frightTimer = 0;
  chain = 0;
  bonus: Bonus | null = null;
  readonly particles: Particle[] = [];
  readonly popups: Popup[] = [];

  onEvent: (event: GameEvent) => void = () => {};

  private eaten = 0;
  private bonusesShown = 0;
  private extraLifeGiven = false;
  private readonly enemyCtx: EnemyContext;

  constructor(best: number) {
    this.best = best;
    this.maze = new Maze(MAZES[0]);
    this.enemyCtx = {
      player: this.player, scatter: true, speed: 0, frightSpeed: 0, returnSpeed: 0, tunnelFactor: 1,
    };
    this.resetRound();
  }

  /** Scatter = enemies head for their corners; otherwise they chase. */
  get scatter(): boolean {
    return this.modeIndex < this.tuning.schedule.length && this.modeIndex % 2 === 0;
  }

  get frightFlashing(): boolean {
    return this.frightTimer > 0 && this.frightTimer < FRIGHT_FLASH_TIME;
  }

  newGame(): void {
    this.score = 0;
    this.lives = START_LIVES;
    this.level = 1;
    this.newBest = false;
    this.extraLifeGiven = false;
    this.paused = false;
    this.particles.length = 0;
    this.popups.length = 0;
    this.startLevel();
    this.onEvent("start");
  }

  update(dt: number): void {
    if (this.paused) return;
    this.updateEffects(dt);
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    switch (this.state) {
      case "ready":
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) this.state = "playing";
        break;
      case "playing":
        this.updatePlaying(dt);
        break;
      case "dying":
        this.updateDying(dt);
        break;
      case "clear":
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.level++;
          this.startLevel();
        }
        break;
      default:
        break;
    }
  }

  private startLevel(): void {
    this.tuning = levelTuning(this.level);
    this.maze = new Maze(MAZES[(this.level - 1) % MAZES.length]);
    this.eaten = 0;
    this.bonusesShown = 0;
    this.resetRound();
    this.state = "ready";
    this.stateTimer = READY_TIME;
  }

  /** Puts everyone back at their start. Bits already eaten stay eaten. */
  private resetRound(): void {
    this.player.reset(this.maze);
    this.enemies.forEach((e, i) => e.reset(this.maze, 0.5 + i * this.tuning.releaseInterval));
    this.modeIndex = 0;
    this.modeTimer = this.tuning.schedule[0];
    this.frightTimer = 0;
    this.chain = 0;
    this.bonus = null;
    this.freeze = 0;
    this.shattered = false;
  }

  private updatePlaying(dt: number): void {
    const t = this.tuning;

    // Mode timers. The scatter/chase clock stops while enemies are frightened.
    if (this.frightTimer > 0) {
      this.frightTimer -= dt;
      if (this.frightTimer <= 0) {
        this.frightTimer = 0;
        for (const e of this.enemies) e.frightened = false;
      }
    } else if (this.modeIndex < t.schedule.length) {
      this.modeTimer -= dt;
      if (this.modeTimer <= 0) {
        this.modeIndex++;
        this.modeTimer = t.schedule[this.modeIndex] ?? Infinity;
        // Turning around on a mode switch is the player's cue that something changed.
        for (const e of this.enemies) if (e.state === "active") e.reverse();
      }
    }

    this.player.update(dt, t.playerSpeed);
    this.eatAt(this.player.tileX, this.player.tileY);
    if (this.state !== "playing") return; // level cleared

    const ctx = this.enemyCtx;
    ctx.scatter = this.scatter;
    ctx.speed = t.enemySpeed;
    ctx.frightSpeed = t.frightSpeed;
    ctx.returnSpeed = t.returnSpeed;
    ctx.tunnelFactor = t.tunnelFactor;
    for (const e of this.enemies) e.update(dt, ctx);

    this.checkCollisions();

    if (this.bonus) {
      this.bonus.timer -= dt;
      if (this.bonus.timer <= 0) this.bonus = null;
    }
  }

  private eatAt(x: number, y: number): void {
    const item = this.maze.take(x, y);
    if (item === ITEM_BIT) {
      this.addScore(POINTS_BIT);
      this.onEvent("bit");
    } else if (item === ITEM_CORE) {
      this.addScore(POINTS_CORE);
      this.startFright();
      this.burst(x, y, COLORS.core, 14, 3);
      this.onEvent("core");
    }

    if (item !== 0) {
      this.eaten++;
      // A bonus chip appears after a third and two thirds of the bits are gone.
      const next = Math.floor((this.maze.total * (this.bonusesShown + 1)) / 3);
      if (this.bonusesShown < 2 && this.eaten >= next) {
        this.bonusesShown++;
        const points = BONUS_POINTS[Math.min(this.level - 1, BONUS_POINTS.length - 1)];
        const start = this.maze.playerStart;
        this.bonus = { x: start.x, y: start.y, timer: BONUS_DURATION, points };
      }
    }

    const b = this.bonus;
    if (b && b.x === x && b.y === y) {
      this.addScore(b.points);
      this.popup(x, y, String(b.points), COLORS.bonus);
      this.burst(x, y, COLORS.bonus, 12, 3);
      this.bonus = null;
      this.onEvent("bonus");
    }

    if (this.maze.remaining === 0) {
      this.state = "clear";
      this.stateTimer = CLEAR_TIME;
      this.bonus = null;
      this.frightTimer = 0;
      this.onEvent("clear");
    }
  }

  private startFright(): void {
    this.frightTimer = this.tuning.frightTime;
    this.chain = 0;
    for (const e of this.enemies) e.frighten();
  }

  private checkCollisions(): void {
    const p = this.player;
    const w = this.maze.w;
    for (const e of this.enemies) {
      if (e.state !== "active") continue;
      let dx = Math.abs(p.x - e.x);
      dx = Math.min(dx, w - dx);
      const dy = Math.abs(p.y - e.y);
      if (dx * dx + dy * dy > COLLIDE_DIST * COLLIDE_DIST) continue;

      if (e.frightened) {
        const points = POINTS_ENEMY[Math.min(this.chain, POINTS_ENEMY.length - 1)];
        this.chain++;
        this.addScore(points);
        this.popup(e.x, e.y, String(points), e.color);
        this.burst(e.x, e.y, e.color, 18, 5);
        e.eaten();
        this.freeze = EAT_FREEZE;
        this.onEvent("enemy");
      } else {
        this.state = "dying";
        this.stateTimer = DEATH_TIME;
        this.shattered = false;
        this.frightTimer = 0;
        this.onEvent("death");
        return;
      }
    }
  }

  private updateDying(dt: number): void {
    this.stateTimer -= dt;
    if (!this.shattered && this.stateTimer <= DEATH_TIME - 0.6) {
      this.shattered = true;
      this.burst(this.player.x, this.player.y, COLORS.player, 36, 6);
    }
    if (this.stateTimer > 0) return;

    this.lives--;
    if (this.lives <= 0) {
      this.state = "gameover";
      this.onEvent("gameover");
    } else {
      this.resetRound();
      this.state = "ready";
      this.stateTimer = READY_TIME * 0.7;
    }
  }

  private addScore(points: number): void {
    this.score += points;
    if (!this.extraLifeGiven && this.score >= EXTRA_LIFE_AT) {
      this.extraLifeGiven = true;
      this.lives++;
      this.popup(this.player.x, this.player.y - 1, "+1 LIFE", COLORS.player);
      this.onEvent("extra-life");
    }
    if (this.score > this.best) {
      this.best = this.score;
      this.newBest = true;
    }
  }

  private popup(x: number, y: number, text: string, color: string): void {
    this.popups.push({ x, y, text, color, life: 1 });
  }

  private burst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      const life = 0.5 + Math.random() * 0.6;
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life, max: life, color, size: 0.08 + Math.random() * 0.1,
      });
    }
  }

  private updateEffects(dt: number): void {
    const drag = Math.max(0, 1 - 3 * dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.y -= dt * 0.9;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
  }
}
