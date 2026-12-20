import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  // "./" keeps links working on any host (Firebase Hosting or GitHub Pages sub-folder)
  base: "./",
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/apple-touch-icon.png"],
      manifest: {
        name: "Fit Me Up",
        short_name: "Fit Me Up",
        description: "Track meals, weight, body measures, workouts and Coptic fasting days.",
        theme_color: "#1c3d73",
        background_color: "#07101e",
        display: "standalone",
        start_url: "./",
        scope: "./",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: { globPatterns: ["**/*.{js,css,html,png,woff2}"] },
    }),
  ],
  server: { port: 5173, host: "127.0.0.1" },
});
