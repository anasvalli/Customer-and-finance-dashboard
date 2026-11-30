import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [react(), tailwind(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['icon.svg'],
    workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
    manifest: {
      name: 'Yahya-G Shop Manager', short_name: 'Yahya-G', display: 'standalone', start_url: '/',
      theme_color: '#6366f1', background_color: '#ffffff',
      icons: [192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' })),
    },
  })],
})
