import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Installable PWA: web manifest + a service worker that precaches the
    // app shell. API calls go to another origin and are never cached, so
    // data is always live; only the static UI works offline.
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/logo.svg", "icons/favicon-64.png", "icons/apple-touch-icon.png"],
      manifest: {
        name: "NonyFi",
        short_name: "NonyFi",
        description: "NonyFi - manage your WiFi hotspots, vouchers, sales and payouts.",
        start_url: "/app",
        scope: "/",
        display: "standalone",
        orientation: "any",
        background_color: "#111318",
        theme_color: "#1e8c78",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "/icons/logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,ico,woff2}"],
        // The share-preview image is for crawlers, not the offline app.
        globIgnores: ["og.png", "shots/**"],
        // New versions take over open tabs straight away.
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
        // The voucher PDF renderer makes the main bundle large.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
});
