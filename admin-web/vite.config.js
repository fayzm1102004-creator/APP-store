import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'url'

// Align process.cwd() with the resolved project root to avoid junction path mismatches in Vite/esbuild
const projectRoot = fileURLToPath(new URL('.', import.meta.url))
try {
  process.chdir(projectRoot)
} catch (_) {}

const createBackendProxy = (target) => ({
  target,
  changeOrigin: true,
  secure: true,
  configure: (proxy) => {
    proxy.on('proxyReq', (proxyReq) => {
      // Align Origin/Referer with backend target so CSRF origin validation passes from local dev/preview ports
      if (proxyReq.getHeader('origin')) {
        proxyReq.setHeader('origin', target)
      }
      const referer = proxyReq.getHeader('referer')
      if (referer) {
        try {
          const parsed = new URL(String(referer))
          proxyReq.setHeader('referer', `${target}${parsed.pathname}${parsed.search}`)
        } catch (_) {}
      }
    })
    proxy.on('proxyRes', (proxyRes, req) => {
      // On local HTTP dev/preview, strip __Host- prefix and Secure flag so localhost stores HttpOnly & CSRF cookies
      const isHttpsClient =
        Boolean(req.socket?.encrypted) ||
        String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https'
      if (!isHttpsClient) {
        if (Array.isArray(proxyRes.headers['set-cookie'])) {
          proxyRes.headers['set-cookie'] = proxyRes.headers['set-cookie'].map((cookie) =>
            cookie
              .replace(/^__Host-/i, '')
              .replace(/;\s*Secure\b/gi, '')
              .replace(/;\s*Domain=[^;]+/gi, '')
          )
        }
        delete proxyRes.headers['strict-transport-security']
      }
    })
  },
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, '')
  const proxyTarget = (env.VITE_API_PROXY_TARGET || '').trim().replace(/\/+$/, '')
  const proxy = proxyTarget
    ? {
        '/api': createBackendProxy(proxyTarget),
        '/uploads': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
        },
      }
    : undefined

  return {
    root: projectRoot,
    plugins: [
      react(),
      tailwindcss(),
    ],
    server: {
      port: 5173,
      host: true,
      ...(proxy ? { proxy } : {}),
    },
    preview: {
      port: 4173,
      host: true,
      ...(proxy ? { proxy } : {}),
    },
    esbuild: {
      drop: mode === 'production' ? ['console', 'debugger'] : [],
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 350,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('@react-google-maps')) {
                return 'vendor-maps';
              }
              if (id.includes('react-dom')) {
                return 'vendor-react-dom';
              }
              if (id.includes('react-router-dom') || id.includes('react-router')) {
                return 'vendor-router';
              }
              if (id.includes('react/') || id.includes('/react/')) {
                return 'vendor-react-core';
              }
              if (id.includes('axios') || id.includes('jwt-decode')) {
                return 'vendor-utils';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('i18next') || id.includes('react-i18next')) {
                return 'vendor-i18n';
              }
            }
          },
        },
      },
    },
  }
})
