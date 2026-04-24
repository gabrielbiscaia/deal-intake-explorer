import path from 'node:path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    // Dev server Host header check. Default is localhost-only; widen just enough
    // for Docker-networked browser tooling. Opt in to `true` (any host) behind
    // an env flag — keeps the default safe against DNS rebinding.
    allowedHosts: process.env.VITE_ALLOW_ALL_HOSTS
      ? true
      : ['localhost', 'host.docker.internal'],
  },
  test: {
    // Tests live in a dedicated `tests/` tree that mirrors `src/`. Default
    // environment is Node (pure-function tests at the API boundary and wire
    // layer). Tests that need DOM APIs (e.g. renderHook, window.setTimeout)
    // opt in via `// @vitest-environment jsdom` at the top of the file. The
    // jsdom and @testing-library/react dev-deps are installed but not global,
    // so the harness stays lean for the majority of tests that don't need them.
    include: ['tests/**/*.test.{ts,tsx}'],
  },
})
