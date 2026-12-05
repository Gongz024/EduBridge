import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// index.html is the static landing page; app.html is the React app.
// Every extensionless page path other than "/" (e.g. /login, /dashboard) loads the React app.
function serveAppRoutes(req, _res, next) {
  const path = req.url.split('?')[0]
  const isAppRoute =
    req.method === 'GET' &&
    path !== '/' &&
    !path.includes('.') &&
    !/^\/(api|@|src|node_modules|assets)\b/.test(path) &&
    req.headers.accept?.includes('text/html')
  if (isAppRoute) req.url = '/app.html'
  next()
}

const appRoutes = {
  name: 'app-routes',
  configureServer(server) {
    server.middlewares.use(serveAppRoutes)
  },
  configurePreviewServer(server) {
    server.middlewares.use(serveAppRoutes)
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), appRoutes],
  // client.js calls the relative /api path; forward it to the Spring Boot backend in dev
  server: {
    open: '/', // npm run dev opens the landing page
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        app: fileURLToPath(new URL('app.html', import.meta.url)),
      },
    },
  },
})
 