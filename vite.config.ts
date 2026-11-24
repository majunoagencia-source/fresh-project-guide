import { defineConfig, type PluginOption } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

const SPA_FALLBACK_QUERY_KEY = "__lovable_spa";

const spaFallbackArtifacts = (): PluginOption => ({
  name: "spa-fallback-artifacts",
  generateBundle(this: { emitFile: (asset: { type: "asset"; fileName: string; source: string }) => void }) {
    this.emitFile({
      type: "asset",
      fileName: "_redirects",
      source: "/* /index.html 200\n",
    });

    this.emitFile({
      type: "asset",
      fileName: "404.html",
      source: `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Redirecionando…</title>
    <script>
      (function () {
        var redirect = window.location.pathname + window.location.search + window.location.hash;
        var target = '/?${SPA_FALLBACK_QUERY_KEY}=' + encodeURIComponent(redirect);
        window.location.replace(target);
      })();
    </script>
  </head>
  <body></body>
</html>`,
    });

    this.emitFile({
      type: "asset",
      fileName: ".htaccess",
      source: `<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]
  RewriteRule . /index.html [L]
</IfModule>

<IfModule mod_headers.c>
  <FilesMatch "^(index\\.html|404\\.html|sw\\.js|manifest\\.webmanifest)$">
    Header set Cache-Control "no-cache, no-store, must-revalidate"
    Header set Pragma "no-cache"
    Header set Expires "0"
  </FilesMatch>
</IfModule>
`,
    });
  },
});

export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    spaFallbackArtifacts(),
    VitePWA({
      injectRegister: false,
      registerType: "autoUpdate",
      includeAssets: ["favicon-v3.png", "pwa-icon-192-v3.png", "pwa-icon-512-v3.png", "pwa-icon-512-maskable-v3.png"],
      manifest: {
        name: "Criarte com Propósito",
        short_name: "Criarte",
        description: "Plataforma de cursos criativos - Criarte com Propósito",
        theme_color: "#E91E63",
        background_color: "#0F0F0F",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        icons: [
          {
            src: "/pwa-icon-192-v3.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-icon-512-v3.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/pwa-icon-512-maskable-v3.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/~oauth/, /^\/api\//],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/yrmkfhqfkprlddynihpf\.supabase\.co\/.*/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "supabase-api",
              networkTimeoutSeconds: 10,
              expiration: { maxEntries: 50, maxAgeSeconds: 300 },
            },
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
            handler: "CacheFirst",
            options: {
              cacheName: "images",
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
