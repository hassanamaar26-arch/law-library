import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// APP=1 builds the Capacitor (APK) bundle: no service worker, assets ship inside the APK.
const isApp = !!process.env.APP;

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version + (process.env.GITHUB_SHA ? `+${process.env.GITHUB_SHA.slice(0, 7)}` : '')) },
  build: { chunkSizeWarningLimit: 2000 }, // per-subject content chunks are big by design (lazy)
  plugins: [
    react(),
    tailwindcss(),
    !isApp &&
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
        manifest: {
          name: 'المكتبة القانونية — محمد الزمو',
          short_name: 'المكتبة القانونية',
          description: '12 مادة قانونية بالدروس والأسئلة والبطاقات والامتحانات',
          lang: 'ar',
          dir: 'rtl',
          start_url: './',
          scope: './',
          display: 'standalone',
          background_color: '#0A0F1D',
          theme_color: '#0A0F1D',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // app shell + all lesson text/questions/cards are precached; infographic images are cached on first view
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
          globIgnores: ['**/search-*.json'], // search indexes (8 MB) are cached on first search instead
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: ({ url }) => /\/assets\/search-[^/]+\.json$/.test(url.pathname),
              handler: 'CacheFirst',
              options: { cacheName: 'search', expiration: { maxEntries: 30 } },
            },
            {
              urlPattern: ({ url }) => url.pathname.includes('/img/'),
              handler: 'CacheFirst',
              options: { cacheName: 'images', expiration: { maxEntries: 400 } },
            },
          ],
        },
      }),
  ],
  test: { globals: true, environment: 'node', include: ['src/**/*.test.ts', 'tools/**/*.test.ts'] },
});
