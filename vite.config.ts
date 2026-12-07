import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { lectureSpeech } from './server/lectureSpeech'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'STILLROOM_AZURE_SPEECH_')
  return {
    base: process.env.GITHUB_ACTIONS ? `/${process.env.GITHUB_REPOSITORY?.split('/')[1] || 'azmoodeh'}/` : '/',
    plugins: [
      react(),
      lectureSpeech({
        key: env.STILLROOM_AZURE_SPEECH_KEY,
        region: env.STILLROOM_AZURE_SPEECH_REGION,
      }),
      VitePWA({
        registerType: 'prompt',
        injectRegister: null,
        manifest: {
          id: './',
          name: 'آزموده',
          short_name: 'آزموده',
          description: 'تمرین آزمون و مرور پاسخ‌ها',
          lang: 'fa',
          dir: 'rtl',
          start_url: './',
          scope: './',
          display: 'standalone',
          theme_color: '#f4f5f2',
          background_color: '#f4f5f2',
          icons: [
            { src: 'azmoodeh-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'azmoodeh-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'azmoodeh-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{html,js,css,svg,png,webp,woff,woff2,ttf,webmanifest}'],
          navigateFallback: 'index.html',
        },
      }),
    ],
  }
})
