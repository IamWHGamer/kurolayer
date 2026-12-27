import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

// Leva junto o leitor de etiquetas (Tesseract), para funcionar sem internet.
const leitor = {
  name: 'leitor-de-etiquetas',
  writeBundle({ dir }) {
    const destino = path.join(dir, 'ocr'); fs.mkdirSync(destino, { recursive: true })
    const m = 'node_modules'
    fs.copyFileSync(`${m}/tesseract.js/dist/worker.min.js`, `${destino}/worker.min.js`)
    for (const n of ['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm']) fs.copyFileSync(`${m}/tesseract.js-core/${n}.wasm.js`, `${destino}/${n}.wasm.js`)
    fs.copyFileSync(`${m}/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz`, `${destino}/eng.traineddata.gz`)
  },
}

export default defineConfig({
  base: './',
  plugins: [react(), leitor],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:4780', '/fotos': 'http://127.0.0.1:4780' } },
})
