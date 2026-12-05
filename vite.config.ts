import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths so the build works from any host or sub-folder
  // (GitHub Pages, Cloudflare Pages, a Telegram Mini App URL, ...).
  base: "./",
  // Allow tunnel hosts (cloudflared / ngrok) when testing inside Telegram.
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
});
