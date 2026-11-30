import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  // GitHub Pages serves the site from https://<user>.github.io/MAGIC-STUDIO/.
  // `vite build` and `vite preview` use that subpath; the dev server keeps serving from "/".
  base: command === 'build' || isPreview ? '/MAGIC-STUDIO/' : '/',
}))
