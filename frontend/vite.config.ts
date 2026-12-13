import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The API is served under /api by the NestJS backend. Proxying it keeps the
// session cookie same-origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
