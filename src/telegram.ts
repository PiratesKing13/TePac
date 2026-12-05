// Thin, optional bridge to Telegram Mini Apps. Outside Telegram it does nothing,
// so the game runs in any browser. See docs/telegram-setup.md.

type ImpactStyle = "light" | "medium" | "heavy" | "rigid" | "soft";
type NotificationType = "error" | "success" | "warning";

interface TelegramWebApp {
  version: string;
  platform: string;
  ready(): void;
  expand(): void;
  isVersionAtLeast(version: string): boolean;
  onEvent(event: string, handler: () => void): void;
  disableVerticalSwipes?(): void;
  enableClosingConfirmation?(): void;
  disableClosingConfirmation?(): void;
  lockOrientation?(): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  setBottomBarColor?(color: string): void;
  HapticFeedback?: {
    impactOccurred(style: ImpactStyle): void;
    notificationOccurred(type: NotificationType): void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

const SCRIPT_URL = "https://telegram.org/js/telegram-web-app.js";
let webApp: TelegramWebApp | null = null;
let confirmClose = false;
const hiddenHandlers: Array<() => void> = [];

/** Telegram opens Mini Apps with launch data in the URL hash. */
export function isInsideTelegram(): boolean {
  try {
    return /tgWebApp(Data|Version|Platform)=/.test(location.hash) ||
      sessionStorage.getItem("__telegram__initParams") !== null;
  } catch {
    return false;
  }
}

/** Loads Telegram's script only when running inside Telegram, then sets the app up. */
export function initTelegram(background: string): void {
  if (!isInsideTelegram()) return;
  const script = document.createElement("script");
  script.src = SCRIPT_URL;
  script.async = true;
  script.onload = () => {
    const tg = window.Telegram?.WebApp;
    if (!tg) return;
    webApp = tg;
    tg.ready();
    tg.expand();
    // Each feature arrived in a different Telegram version; skip what the client lacks.
    attempt("7.7", () => tg.disableVerticalSwipes?.()); // otherwise swiping down to steer minimizes the app
    attempt("6.1", () => {
      tg.setHeaderColor?.(background);
      tg.setBackgroundColor?.(background);
    });
    attempt("7.10", () => tg.setBottomBarColor?.(background));
    if (tg.platform === "ios" || tg.platform === "android") {
      attempt("8.0", () => tg.lockOrientation?.()); // stay in the orientation it opened in
    }
    attempt("8.0", () => tg.onEvent("deactivated", () => hiddenHandlers.forEach((h) => h())));
    applyCloseConfirmation();
    document.documentElement.classList.add("in-telegram");
  };
  document.head.appendChild(script);
}

/** Runs `handler` when the user minimizes the Mini App or switches away from it. */
export function onAppHidden(handler: () => void): void {
  hiddenHandlers.push(handler);
}

/** While on, Telegram asks "Close anyway?" before closing, so a swipe can't end a run by accident. */
export function setCloseConfirmation(on: boolean): void {
  if (on === confirmClose) return;
  confirmClose = on;
  applyCloseConfirmation();
}

function applyCloseConfirmation(): void {
  const tg = webApp;
  if (!tg) return;
  attempt("6.2", () => (confirmClose ? tg.enableClosingConfirmation?.() : tg.disableClosingConfirmation?.()));
}

function attempt(minVersion: string, fn: () => void): void {
  if (!webApp?.isVersionAtLeast(minVersion)) return;
  try {
    fn();
  } catch {
    // A client that misreports its version: carry on without this feature.
  }
}

const VIBRATE_MS: Record<ImpactStyle | NotificationType, number> = {
  light: 8, soft: 8, medium: 15, rigid: 20, heavy: 25, success: 20, warning: 30, error: 60,
};

/** Telegram haptics when available, otherwise the browser's vibrate (Android only). */
export function haptic(kind: ImpactStyle | NotificationType): void {
  const hf = webApp?.isVersionAtLeast("6.1") ? webApp.HapticFeedback : undefined;
  if (hf) {
    if (kind === "error" || kind === "success" || kind === "warning") hf.notificationOccurred(kind);
    else hf.impactOccurred(kind);
    return;
  }
  // Browsers refuse vibration until the user has tapped the page.
  const activated = navigator.userActivation?.hasBeenActive ?? true;
  if ("vibrate" in navigator && activated) navigator.vibrate(VIBRATE_MS[kind]);
}
