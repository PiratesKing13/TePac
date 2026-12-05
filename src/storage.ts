import { STORAGE_PREFIX } from "./config";

// localStorage for now. In Telegram this can later move to CloudStorage or your own server.

function read(key: string): string | null {
  try {
    return localStorage.getItem(STORAGE_PREFIX + key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, value);
  } catch {
    // Storage can be unavailable (private mode); the game still works.
  }
}

export const loadBest = (): number => Number(read("best")) || 0;

export function saveBest(score: number): void {
  if (score > loadBest()) write("best", String(score));
}

export const loadMuted = (): boolean => read("muted") === "1";

export const saveMuted = (muted: boolean): void => write("muted", muted ? "1" : "0");
