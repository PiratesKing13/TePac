import { DOWN, NONE, RIGHT, isHorizontal, opposite, type Dir } from "./dirs";
import type { Maze, Point } from "./maze";

/**
 * Something that moves along the maze grid. Positions are in tiles, and tile
 * centers sit on whole numbers. Between centers a mover travels in a straight
 * line; at each center it picks its next direction.
 */
export abstract class Mover {
  x = 0;
  y = 0;
  dir: Dir = NONE;
  protected maze!: Maze;

  get tileX(): number {
    return this.maze.wrapX(Math.round(this.x));
  }

  get tileY(): number {
    return Math.round(this.y);
  }

  atCenter(): boolean {
    return Number.isInteger(this.x) && Number.isInteger(this.y);
  }

  reverse(): void {
    this.dir = opposite(this.dir);
  }

  protected place(maze: Maze, p: Point): void {
    this.maze = maze;
    this.x = p.x;
    this.y = p.y;
    this.dir = NONE;
  }

  /** Called at every tile center. Return NONE to stop there. */
  protected abstract chooseDir(): Dir;

  /** Called each time the mover arrives on a tile center. */
  protected onCenter(): void {}

  /** Moves up to `dist` tiles and returns the distance actually travelled. */
  protected move(dist: number): number {
    let moved = 0;
    for (let guard = 0; dist > 1e-9 && guard < 16; guard++) {
      if (this.atCenter()) {
        this.dir = this.chooseDir();
        if (this.dir === NONE) break;
      }
      const horizontal = isHorizontal(this.dir);
      const forward = this.dir === RIGHT || this.dir === DOWN ? 1 : -1;
      const pos = horizontal ? this.x : this.y;
      const next = forward > 0 ? Math.floor(pos) + 1 : Math.ceil(pos) - 1;
      const gap = Math.abs(next - pos);

      if (dist < gap) {
        if (horizontal) this.x += forward * dist;
        else this.y += forward * dist;
        moved += dist;
        break;
      }
      // Snap exactly onto the center (wrapping through side tunnels).
      if (horizontal) this.x = this.maze.wrapX(next);
      else this.y = next;
      dist -= gap;
      moved += gap;
      this.onCenter();
    }
    return moved;
  }
}
