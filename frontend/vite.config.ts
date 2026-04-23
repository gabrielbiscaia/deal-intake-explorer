import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Dev server Host header check. Default is localhost-only; widen just enough
    // for Docker-networked browser tooling. Opt in to `true` (any host) behind
    // an env flag — keeps the default safe against DNS rebinding.
    allowedHosts: process.env.VITE_ALLOW_ALL_HOSTS
      ? true
      : ['localhost', 'host.docker.internal'],
  },
})
