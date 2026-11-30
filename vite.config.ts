import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Lokal '/', auf GitHub Pages '/<repo-name>/' (wird vom Deploy-Workflow gesetzt)
  base: process.env.BASE_PATH ?? '/',
  server: { port: 5173, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Ralfs To Do',
        short_name: 'To Do',
        description: 'Aufgaben und Listen – synchronisiert über Dropbox',
        lang: 'de',
        theme_color: '#1c1c1c',
        background_color: '#1c1c1c',
        display: 'standalone',
        start_url: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/oauth/],
      },
    }),
  ],
});
