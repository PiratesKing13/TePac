import { DIRS, DX, DY, type Dir } from "./dirs";

export interface Point {
  x: number;
  y: number;
}

/**
 * A maze layout. Every row must be the same width.
 *   #  wall          .  bit           o  power core
 *   P  player start  S  enemy spawn port
 *   (space) empty floor. An open tile on the left/right edge makes a wrap-around tunnel.
 */
export interface MazeDef {
  name: string;
  wallColor: string;
  rows: readonly string[];
}

export const ITEM_NONE = 0;
export const ITEM_BIT = 1;
export const ITEM_CORE = 2;

export class Maze {
  readonly def: MazeDef;
  readonly w: number;
  readonly h: number;
  readonly walls: Uint8Array;
  readonly items: Uint8Array;
  readonly playerStart: Point;
  readonly port: Point;
  readonly total: number;
  remaining: number;
  private readonly tunnelRows: boolean[];
  private readonly portDist: Int16Array;

  constructor(def: MazeDef) {
    this.def = def;
    const rows = def.rows;
    this.h = rows.length;
    this.w = rows[0]?.length ?? 0;
    this.walls = new Uint8Array(this.w * this.h);
    this.items = new Uint8Array(this.w * this.h);

    let player: Point | null = null;
    let port: Point | null = null;
    let total = 0;
    for (let y = 0; y < this.h; y++) {
      const row = rows[y];
      if (row.length !== this.w) {
        throw new Error(`Maze "${def.name}": row ${y} is ${row.length} wide, expected ${this.w}`);
      }
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        switch (row[x]) {
          case "#": this.walls[i] = 1; break;
          case ".": this.items[i] = ITEM_BIT; total++; break;
          case "o": this.items[i] = ITEM_CORE; total++; break;
          case "P": player = { x, y }; break;
          case "S": port = { x, y }; break;
          case " ": break;
          default:
            throw new Error(`Maze "${def.name}": unknown tile "${row[x]}" at ${x},${y}`);
        }
      }
    }
    if (!player || !port) throw new Error(`Maze "${def.name}" needs one P and one S`);
    this.playerStart = player;
    this.port = port;
    this.total = total;
    this.remaining = total;
    this.tunnelRows = rows.map((r) => r[0] !== "#" || r[this.w - 1] !== "#");
    this.portDist = this.distancesFrom(port);
  }

  wrapX(x: number): number {
    return ((x % this.w) + this.w) % this.w;
  }

  isWall(x: number, y: number): boolean {
    if (y < 0 || y >= this.h) return true;
    return this.walls[y * this.w + this.wrapX(x)] === 1;
  }

  canMove(x: number, y: number, d: Dir): boolean {
    return !this.isWall(x + DX[d], y + DY[d]);
  }

  /** True near the ends of a wrap-around tunnel row. */
  inTunnel(x: number, y: number): boolean {
    const row = Math.round(y);
    return this.tunnelRows[row] === true && (x < 1.5 || x > this.w - 2.5);
  }

  /** Removes and returns the item on a tile. */
  take(x: number, y: number): number {
    if (y < 0 || y >= this.h) return ITEM_NONE;
    const i = y * this.w + this.wrapX(x);
    const item = this.items[i];
    if (item !== ITEM_NONE) {
      this.items[i] = ITEM_NONE;
      this.remaining--;
    }
    return item;
  }

  /** Steps from a tile to the spawn port (-1 if unreachable). Eaten enemies follow this home. */
  distToPort(x: number, y: number): number {
    if (y < 0 || y >= this.h) return -1;
    return this.portDist[y * this.w + this.wrapX(x)];
  }

  /** Lists layout problems (unreachable tiles, dead ends). Checked in development builds. */
  problems(): string[] {
    const out: string[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.isWall(x, y)) continue;
        if (this.distToPort(x, y) < 0) out.push(`unreachable tile at ${x},${y}`);
        const exits = DIRS.filter((d) => this.canMove(x, y, d)).length;
        if (exits < 2) out.push(`dead end at ${x},${y}`);
      }
    }
    return out;
  }

  private distancesFrom(from: Point): Int16Array {
    const dist = new Int16Array(this.w * this.h).fill(-1);
    const start = from.y * this.w + from.x;
    const queue = [start];
    dist[start] = 0;
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head];
      const x = i % this.w;
      const y = (i / this.w) | 0;
      for (const d of DIRS) {
        const nx = x + DX[d];
        const ny = y + DY[d];
        if (this.isWall(nx, ny)) continue;
        const j = ny * this.w + this.wrapX(nx);
        if (dist[j] !== -1) continue;
        dist[j] = dist[i] + 1;
        queue.push(j);
      }
    }
    return dist;
  }
}
