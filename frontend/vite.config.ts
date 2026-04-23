import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Allow browser access from any host — dev only, needed for Docker-networked
    // browser tools and generic tunnels. Production builds are unaffected.
    allowedHosts: true,
  },
})
