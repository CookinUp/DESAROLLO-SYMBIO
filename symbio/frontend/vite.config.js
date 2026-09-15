import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: ['es2015', 'chrome63', 'safari12', 'firefox67'],
    minify: 'terser',
    terserOptions: {
      compress: { drop_console: false },
      format: { comments: false }
    }
  }
})
