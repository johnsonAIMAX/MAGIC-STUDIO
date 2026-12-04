import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  // GitHub Pages serves the site from https://<user>.github.io/MAGIC-STUDIO/.
  // `vite build` and `vite preview` use that subpath; the dev server keeps serving from "/".
  base: command === 'build' || isPreview ? '/MAGIC-STUDIO/' : '/',
  // A fixed port for local development: fail if it is taken rather than moving to another.
  server: { port: 5174, strictPort: true },
  // The background-removal worker is an ES module (it imports onnxruntime-web).
  worker: { format: 'es' },
  // Pre-bundling would break ONNX Runtime's lookup of its .wasm file next to its own module.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
}))
