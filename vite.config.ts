import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Die App liegt später unter https://nico-wurm.github.io/planer/
// darum beginnt jeder Pfad mit /planer/
export default defineConfig({
  base: '/planer/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // push.js: zeigt Benachrichtigungen an (Schritt 7)
      workbox: { importScripts: ['push.js'] },
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      manifest: {
        name: 'Mein Planer',
        short_name: 'Planer',
        description: 'Wochenplanung, Erinnerungen und Gewohnheiten',
        lang: 'de',
        start_url: '/planer/',
        scope: '/planer/',
        display: 'standalone',
        background_color: '#0f1014',
        theme_color: '#0f1014',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
