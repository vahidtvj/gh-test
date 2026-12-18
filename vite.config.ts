import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Agent } from "node:https";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const root = fileURLToPath(new URL(".", import.meta.url));

/**
 * EiBi publishes its schedules as windows-1252 text. The bundled snapshot is
 * decoded here so station names keep their accents in the offline fallback.
 */
function eibiSnapshot(): Plugin {
  const files: Record<string, string> = {
    "virtual:eibi/sked": "data/sked-b26.csv",
  };
  return {
    name: "eibi-snapshot",
    resolveId(id) {
      return id in files ? `\0${id}` : null;
    },
    load(id) {
      const key = id.replace("\0", "");
      const file = files[key];
      if (!file) return null;
      const text = new TextDecoder("windows-1252").decode(
        readFileSync(`${root}${file}`),
      );
      return `export default ${JSON.stringify(text)};`;
    },
  };
}

export default defineConfig({
  // GitHub Pages project site at vahidtvj.github.io/gh-test/ -> base /gh-test/
  base: "/gh-test/",
  server: {
    proxy: {
      // EiBi's certificate is expired; the dev proxy fetches it for us so the
      // browser stays on the same origin (no mixed content, no CORS).
      "/eibi": {
        target: "https://www.eibispace.de",
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/eibi/, "/dx"),
        secure: false,
        agent: new Agent({ rejectUnauthorized: false }),
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    eibiSnapshot(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon-192.png", "icon-512.png"],
      manifest: {
        name: "Pocket Radio",
        short_name: "Pocket Radio",
        description: "Bluetooth radio receiver web app",
        theme_color: "#12302e",
        background_color: "#12302e",
        display: "standalone",
        scope: "./",
        start_url: "./",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
        // Default is js/css/html only, which left the Font Awesome woff2
        // un-cached — icons broke offline.
        globPatterns: ["**/*.{js,css,html,woff,woff2,ttf,png,svg,ico}"],
      },
    }),
  ],
});
