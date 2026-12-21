import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react(), {
    name: 'nutrition-offline-prefetch',
    apply: 'build',
    // The service worker discovers shell assets from the built HTML.
    transformIndexHtml(_html, { bundle }) {
      const page = Object.values(bundle).find(file => file.type === 'chunk' && file.name === 'Nutrition')
      if (!page) throw new Error('Nutrition route missing from offline shell')
      return [{ tag: 'link', attrs: { rel: 'prefetch', as: 'script', href: '/' + page.fileName } }]
    },
  }],
  build: { minify: 'terser', terserOptions: { compress: { passes: 3 } } },
  // In development, anything starting with /api is forwarded to the Express server
  server: { proxy: { '/api': 'http://localhost:4000' } },
})