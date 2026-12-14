import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// APP=1 builds the Capacitor (APK) bundle: no service worker, assets ship inside the APK.
const isApp = !!process.env.APP;

export default defineConfig({
  base: './',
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
        workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'] },
      }),
  ],
  test: { globals: true, environment: 'node', include: ['src/**/*.test.ts', 'tools/**/*.test.ts'] },
});
