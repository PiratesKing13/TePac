import { SPAWN_TIME } from "./config";
import { DIRS, DX, DY, NONE, opposite, type Dir } from "./dirs";
import type { Maze, Point } from "./maze";
import { Mover } from "./mover";
import type { Player } from "./player";

/**
 * The four "glitches", each with its own way of picking a target tile:
 *  - Hunter:    goes straight for the player.
 *  - Ambusher:  aims 4 tiles ahead of where the player is heading.
 *  - Tracker:   follows the player's trail, a few steps behind.
 *  - Patroller: guards its corner and only attacks when the player comes close.
 */
export const ENEMY_KINDS = ["hunter", "ambusher", "tracker", "patroller"] as const;
export type EnemyKind = (typeof ENEMY_KINDS)[number];

export const ENEMY_COLORS: Record<EnemyKind, string> = {
  hunter: "#ff4d5e",
  ambusher: "#ffb52e",
  tracker: "#c084fc",
  patroller: "#ff6ad5",
};

export type EnemyState = "waiting" | "spawning" | "active" | "returning";

export interface EnemyContext {
  player: Player;
  scatter: boolean;
  speed: number;
  frightSpeed: number;
  returnSpeed: number;
  tunnelFactor: number;
}

const AMBUSH_AHEAD = 4;
const TRACK_BEHIND = 6;
const PATROL_RANGE = 8;

export class Enemy extends Mover {
  readonly kind: EnemyKind;
  readonly index: number;
  readonly color: string;
  state: EnemyState = "waiting";
  /** Countdown for waiting / spawning. */
  timer = 0;
  frightened = false;
  readonly target: Point = { x: 0, y: 0 };

  constructor(kind: EnemyKind, index: number) {
    super();
    this.kind = kind;
    this.index = index;
    this.color = ENEMY_COLORS[kind];
  }

  reset(maze: Maze, delay: number): void {
    this.place(maze, maze.port);
    this.state = "waiting";
    this.timer = delay;
    this.frightened = false;
  }

  frighten(): void {
    if (this.state !== "active") return;
    this.frightened = true;
    this.reverse();
  }

  /** Eaten while frightened: fly back to the port as a spark, then respawn. */
  eaten(): void {
    this.frightened = false;
    this.state = "returning";
  }

  update(dt: number, ctx: EnemyContext): void {
    switch (this.state) {
      case "waiting":
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = "spawning";
          this.timer = SPAWN_TIME;
        }
        break;
      case "spawning":
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = "active";
          this.dir = NONE;
        }
        break;
      case "active": {
        this.updateTarget(ctx);
        let speed = this.frightened ? ctx.frightSpeed : ctx.speed;
        if (this.maze.inTunnel(this.x, this.y)) speed *= ctx.tunnelFactor;
        this.move(dt * speed);
        break;
      }
      case "returning":
        this.move(dt * ctx.returnSpeed);
        break;
    }
  }

  protected chooseDir(): Dir {
    const m = this.maze;

    if (this.state === "returning") {
      if (this.x === m.port.x && this.y === m.port.y) {
        this.state = "spawning";
        this.timer = SPAWN_TIME;
        return NONE;
      }
      // Follow the precomputed distance map home (always finds the way).
      let best: Dir = NONE;
      let bestDist = Infinity;
      for (const d of DIRS) {
        if (!m.canMove(this.x, this.y, d)) continue;
        const dist = m.distToPort(this.x + DX[d], this.y + DY[d]);
        if (dist >= 0 && dist < bestDist) {
          bestDist = dist;
          best = d;
        }
      }
      return best;
    }

    if (this.state !== "active") return NONE;

    // Enemies never turn back on their own, except at a dead end.
    const back = opposite(this.dir);
    const options = DIRS.filter((d) => d !== back && m.canMove(this.x, this.y, d));
    if (options.length === 0) return m.canMove(this.x, this.y, back) ? back : NONE;
    if (this.frightened) return options[Math.floor(Math.random() * options.length)];

    let best = options[0];
    let bestDist = Infinity;
    for (const d of options) {
      const dx = this.x + DX[d] - this.target.x;
      const dy = this.y + DY[d] - this.target.y;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  private updateTarget(ctx: EnemyContext): void {
    const p = ctx.player;
    const px = p.tileX;
    const py = p.tileY;
    if (ctx.scatter) return this.setTarget(this.home());

    switch (this.kind) {
      case "hunter":
        return this.setTarget({ x: px, y: py });
      case "ambusher": {
        const d = p.dir !== NONE ? p.dir : p.facing;
        return this.setTarget({ x: px + DX[d] * AMBUSH_AHEAD, y: py + DY[d] * AMBUSH_AHEAD });
      }
      case "tracker": {
        const trail = p.trail;
        return this.setTarget(trail[trail.length - 1 - TRACK_BEHIND] ?? trail[0] ?? { x: px, y: py });
      }
      case "patroller": {
        const dx = px - this.x;
        const dy = py - this.y;
        const near = dx * dx + dy * dy < PATROL_RANGE * PATROL_RANGE;
        return this.setTarget(near ? { x: px, y: py } : this.home());
      }
    }
  }

  /** Each enemy's corner, just outside the maze, used for scatter and patrol. */
  private home(): Point {
    const m = this.maze;
    switch (this.kind) {
      case "hunter": return { x: m.w - 2, y: -3 };
      case "ambusher": return { x: 1, y: -3 };
      case "tracker": return { x: m.w - 2, y: m.h + 2 };
      case "patroller": return { x: 1, y: m.h + 2 };
    }
  }

  private setTarget(p: Point): void {
    this.target.x = p.x;
    this.target.y = p.y;
  }
}
