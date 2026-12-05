import { TURN_GRACE } from "./config";
import { DOWN, LEFT, NONE, RIGHT, isHorizontal, opposite, type Dir } from "./dirs";
import type { Maze, Point } from "./maze";
import { Mover } from "./mover";

const TRAIL_LENGTH = 24;

export class Player extends Mover {
  /** The last direction the player asked for. Kept until it can be taken (turn buffering). */
  want: Dir = NONE;
  /** Last direction moved, used for drawing. Never NONE. */
  facing: Dir = LEFT;
  /** Recent tiles visited, newest last. The Tracker enemy follows it. */
  trail: Point[] = [];
  moving = false;
  /** Animation phase that advances while moving. */
  walk = 0;

  reset(maze: Maze): void {
    this.place(maze, maze.playerStart);
    this.want = NONE;
    this.facing = LEFT;
    this.trail = [];
    this.moving = false;
  }

  update(dt: number, speed: number): void {
    const want = this.want;
    if (want !== NONE && this.dir !== NONE && !this.atCenter()) {
      if (want === opposite(this.dir)) this.dir = want; // reversing is always instant
      else if (want !== this.dir) this.tryLateTurn(want);
    }
    const moved = this.move(speed * dt);
    this.moving = moved > 0;
    if (this.moving) this.walk += moved;
    if (this.dir !== NONE) this.facing = this.dir;
  }

  protected chooseDir(): Dir {
    const m = this.maze;
    if (this.want !== NONE && m.canMove(this.x, this.y, this.want)) return this.want;
    if (this.dir !== NONE && m.canMove(this.x, this.y, this.dir)) return this.dir;
    return NONE;
  }

  protected onCenter(): void {
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > TRAIL_LENGTH) this.trail.shift();
  }

  /** If the player swiped just after passing a junction, snap back and take the turn. */
  private tryLateTurn(want: Dir): void {
    const horizontal = isHorizontal(this.dir);
    const forward = this.dir === RIGHT || this.dir === DOWN ? 1 : -1;
    const pos = horizontal ? this.x : this.y;
    const last = forward > 0 ? Math.floor(pos) : Math.ceil(pos);
    if (Math.abs(pos - last) > TURN_GRACE) return;
    const cx = horizontal ? last : this.x;
    const cy = horizontal ? this.y : last;
    if (!this.maze.canMove(cx, cy, want)) return;
    this.x = this.maze.wrapX(cx);
    this.y = cy;
    this.dir = want;
  }
}
