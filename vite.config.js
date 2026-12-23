import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { applySeoHead } from './src/data/seo.js'

// https://vite.dev/config/
export default defineConfig({
  build: { rollupOptions: { input: { main: 'index.html', admin: 'admin/index.html' } } },
  plugins: [react(), {
    name: 'kiko-page-metadata',
    transformIndexHtml(html, context) {
      if (context.path.startsWith('/admin/')) return html
      const pathname = (context.originalUrl || context.path).split('?')[0]
      return applySeoHead(html, pathname === '/index.html' ? '/' : pathname)
    },
  }],
})
