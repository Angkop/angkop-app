// The legacy build, because phones a few years old can't run the modern one.
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'

GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).href

export async function openPdf(blob: Blob) {
  return getDocument({ data: new Uint8Array(await blob.arrayBuffer()) })
}
