import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { writePages } from './scripts/pages.ts'

const worker = { target: 'http://localhost:8787', ws: true }

const appBeforeInlineScripts: Plugin = {
  name: 'app-before-inline-scripts',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      const app = html.match(/ *<script type="module" crossorigin src="[^"]+"><\/script>\n/)?.[0]
      return app && html.replace(app, '').replace('<title>', `${app.trim()}\n    <title>`)
    },
  },
}

export default defineConfig({
  plugins: [
    appBeforeInlineScripts,
    tanstackRouter({ quoteStyle: 'single' }),
    react(),
    tailwindcss(),
    writePages(),
  ],
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  server: { proxy: { '/api': worker, '/auth': worker } },
})
