import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        // The entry stays /assets/index-*.js (src/pwa/update.tsx looks for
        // it); pages and shared parts go to /assets/c/.
        chunkFileNames: "assets/c/[name]-[hash].js",
        // React and friends change rarely: in their own file they stay
        // cached when a new version of the app is deployed.
        manualChunks: id =>
          /node_modules\/(react|react-dom|scheduler|react-router|@tanstack|zustand)\//.test(id) ? "vendor" : undefined,
        // Single icons would otherwise become dozens of tiny files, each
        // a round trip on a slow connection.
        experimentalMinChunkSize: 20_000,
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    // Installable PWA: web manifest + our own service worker (src/sw.ts)
    // that precaches the app shell and shows push notifications. API calls
    // go to another origin and are never cached, so data is always live.
    // Updates are applied by src/pwa/update.ts (never mid-task).
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "prompt",
      injectRegister: "script-defer",
      includeAssets: ["icons/logo.svg", "icons/favicon-64.png", "icons/apple-touch-icon.png"],
      manifest: {
        name: "NonyFi",
        short_name: "NonyFi",
        description: "NonyFi - manage your WiFi hotspots, vouchers, sales and payouts.",
        id: "/app",
        start_url: "/app",
        scope: "/",
        // Links to NonyFi open in the installed app where the browser
        // supports it, reusing the open window.
        launch_handler: { client_mode: ["navigate-existing", "auto"] },
        handle_links: "preferred",
        // Lets the website tell that the app is installed.
        related_applications: [{ platform: "webapp", url: "https://wifi.thenonya.com/manifest.webmanifest" }],
        prefer_related_applications: false,
        display: "standalone",
        // No orientation: the app follows the phone's own rotation setting.
        // ("any" made Android ignore rotation lock while the app opened.)
        // Android paints the bottom bar from the manifest colour (the top
        // bar follows the page's light/dark theme-color), so it matches
        // the dark app and the launch screen.
        background_color: "#111318",
        theme_color: "#111318",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "/icons/logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        ],
      },
      injectManifest: {
        // Only what every screen needs. Each page is kept the first time it
        // is opened (src/sw.ts), so a first visit on a slow connection does
        // not also download the whole app in the background.
        globPatterns: ["index.html", "assets/index-*.{js,css}", "assets/c/vendor-*.js"],
      },
    }),
  ],
});
