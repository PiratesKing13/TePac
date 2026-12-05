// All the numbers that shape how the game feels live here.

export const GAME_TITLE = "Circuit Chase";
export const STORAGE_PREFIX = "circuit-chase.";

export const START_LIVES = 3;
export const EXTRA_LIFE_AT = 10_000;

export const POINTS_BIT = 10;
export const POINTS_CORE = 50;
/** Points for eating 1st, 2nd, 3rd, 4th frightened enemy in a row. */
export const POINTS_ENEMY = [200, 400, 800, 1600];
/** Bonus chip value by level (last value repeats). */
export const BONUS_POINTS = [100, 300, 500, 700, 1000, 2000, 3000, 5000];
export const BONUS_DURATION = 9; // seconds

export const READY_TIME = 2.2; // seconds before a round starts
export const DEATH_TIME = 1.9;
export const CLEAR_TIME = 2.4;
export const SPAWN_TIME = 0.9; // seconds an enemy takes to materialize
export const FRIGHT_FLASH_TIME = 2; // enemies flash for the last N seconds of fright
export const EAT_FREEZE = 0.35; // short hit-stop when an enemy is eaten

export const COLLIDE_DIST = 0.6; // tiles
/** How far (in tiles) past a junction a turn is still accepted. Makes swipes feel responsive. */
export const TURN_GRACE = 0.35;

export const COLORS = {
  bg: "#070816",
  bit: "#a8ecff",
  core: "#ffe08a",
  bonus: "#ffd166",
  player: "#5dfdb0",
  frightened: "#5b7cff",
  text: "#e8f1ff",
};

export interface Tuning {
  /** Speeds are in tiles per second. */
  playerSpeed: number;
  enemySpeed: number;
  frightSpeed: number;
  returnSpeed: number;
  /** Multiplier for enemies inside side tunnels (lets the player escape). */
  tunnelFactor: number;
  frightTime: number;
  /** Alternating scatter / chase durations in seconds; after the list ends enemies chase forever. */
  schedule: number[];
  /** Seconds between enemies entering the maze at the start of a round. */
  releaseInterval: number;
}

export function levelTuning(level: number): Tuning {
  const l = Math.min(level - 1, 8);
  return {
    playerSpeed: 5.8 + l * 0.2,
    enemySpeed: 5.2 + l * 0.25,
    frightSpeed: 3.2 + l * 0.1,
    returnSpeed: 13,
    tunnelFactor: 0.55,
    frightTime: Math.max(1.5, 7 - l * 0.7),
    schedule: level < 3 ? [6, 20, 6, 20, 4] : [4, 22, 4, 24, 2],
    releaseInterval: Math.max(1.2, 3 - l * 0.25),
  };
}
