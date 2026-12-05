export type Dir = -1 | 0 | 1 | 2 | 3;

export const NONE: Dir = -1;
export const UP: Dir = 0;
export const LEFT: Dir = 1;
export const DOWN: Dir = 2;
export const RIGHT: Dir = 3;

/** The order also sets the tie-break preference when an enemy weighs equal options. */
export const DIRS: readonly Dir[] = [UP, LEFT, DOWN, RIGHT];
export const DX: readonly number[] = [0, -1, 0, 1];
export const DY: readonly number[] = [-1, 0, 1, 0];

export function opposite(d: Dir): Dir {
  return d === NONE ? NONE : (((d + 2) % 4) as Dir);
}

export function isHorizontal(d: Dir): boolean {
  return d === LEFT || d === RIGHT;
}
