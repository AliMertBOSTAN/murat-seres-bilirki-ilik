/**
 * Tutanak okuyucunun görüntü tanıma (Tesseract) dosyaları sitenin kendisinden verilir (/ocr/…): dış sunucuya istek gitmez,
 * belge de tanıma da kullanıcının bilgisayarında kalır. Dosyalar yalnız görüntü okunurken indirilir (~6 MB, bir kez).
 * Geliştirmede node_modules'tan sunulur, derlemede dist/ocr altına kopyalanır. Sürüm değişirse OCR_YOLU da değişmeli (kalıcı önbellek).
 */
import { readFile } from 'node:fs/promises'
import type { Plugin } from 'vite'
import { OCR_YOLU } from '../src/lib/tutanakOku/ocrYolu.ts'

const DOSYALAR: Record<string, string> = {
  'worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'tesseract-core-simd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tur.traineddata.gz': 'node_modules/@tesseract.js-data/tur/4.0.0_best_int/tur.traineddata.gz',
}
export function ocrDosyalari(): Plugin {
  return {
    name: 'seres-ocr-dosyalari',
    configureServer(server) {
      server.middlewares.use(`/${OCR_YOLU}`, (req, res, next) => {
        const ad = (req.url ?? '').split('?')[0].replace(/^\//, ''), yol = Object.hasOwn(DOSYALAR, ad) ? DOSYALAR[ad] : undefined
        if (!yol) return next()
        readFile(yol).then((b) => { res.setHeader('content-type', ad.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); res.end(b) }, next)
      })
    },
    async generateBundle() {
      for (const [ad, yol] of Object.entries(DOSYALAR)) this.emitFile({ type: 'asset', fileName: `${OCR_YOLU}/${ad}`, source: await readFile(yol) })
    },
  }
}
