import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { viteSingleFile } from "vite-plugin-singlefile";

// "npm run build"          → site instalável (PWA) na pasta dist/
// "npm run build:arquivo"  → um único arquivo HTML em dist-arquivo/
// "npm run build:demonstracao" → arquivo único só com dados no navegador (sem login)
export default defineConfig(({ mode }) => {
  const arquivo = mode === "arquivo" || mode === "demonstracao" || mode === "simulado";
  return {
    base: "./",
    define: mode === "demonstracao" ? { "import.meta.env.VITE_MODO": JSON.stringify("local") } : {},
    plugins: [
      react(),
      arquivo
        ? viteSingleFile()
        : VitePWA({
            registerType: "autoUpdate",
            includeAssets: ["icon.svg"],
            manifest: {
              name: "Gestão de Segurança",
              short_name: "Gestão Seg.",
              description: "Gestão administrativa de funcionários de segurança privada",
              lang: "pt-BR",
              theme_color: "#0F2A4F",
              background_color: "#F2F4F8",
              display: "standalone",
              start_url: "./",
              scope: "./",
              id: "gestao-seguranca",
              orientation: "any",
              categories: ["business", "productivity"],
              icons: [
                { src: "icon-192.png", sizes: "192x192", type: "image/png" },
                { src: "icon-512.png", sizes: "512x512", type: "image/png" },
                { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
              ],
            },
            workbox: {
              globPatterns: ["**/*.{js,css,html,svg,png,woff2}"], maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
              navigateFallback: "index.html",
              navigateFallbackDenylist: [/^\/__/],
              runtimeCaching: [
                { urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i, handler: "StaleWhileRevalidate", options: { cacheName: "fontes-css" } },
                { urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i, handler: "CacheFirst", options: { cacheName: "fontes", expiration: { maxEntries: 20, maxAgeSeconds: 31536000 }, cacheableResponse: { statuses: [0, 200] } } },
              ],
            },
          }),
    ],
    build: { outDir: mode === "demonstracao" ? "dist-demonstracao" : mode === "simulado" ? "dist-simulado" : arquivo ? "dist-arquivo" : "dist", chunkSizeWarningLimit: 2000 },
    test: { environment: "node" },
  };
});
