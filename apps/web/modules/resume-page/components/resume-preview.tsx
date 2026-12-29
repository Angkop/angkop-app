'use client'

import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { ErrorMessage } from '@/components/error-message'
import { cn } from '@/lib/utils'
import { ResumePreviewSkeleton } from './resume-skeleton'

// Drawn at twice the PDF's own size so text stays sharp on high-density screens.
const RENDER_SCALE = 2

function PreviewPage({ file, pageNumber }: { file: PDFDocumentProxy; pageNumber: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [text, setText] = useState('')

  useEffect(() => {
    let isCancelled = false
    let cancelRender: (() => void) | null = null

    async function draw() {
      const page = await file.getPage(pageNumber)
      const canvas = canvasRef.current
      if (isCancelled || !canvas) return
      const viewport = page.getViewport({ scale: RENDER_SCALE })
      canvas.width = viewport.width
      canvas.height = viewport.height
      const task = page.render({ canvas, viewport })
      cancelRender = () => task.cancel()
      await task.promise
      const { items } = await page.getTextContent()
      if (!isCancelled) setText(items.map((item) => ('str' in item ? item.str : '')).join(' '))
    }

    // Rejects when a newer file replaces this one mid-draw, which is expected.
    draw().catch(() => undefined)
    return () => {
      isCancelled = true
      cancelRender?.()
    }
  }, [file, pageNumber])

  return (
    <li className="overflow-hidden rounded-md border border-border bg-background shadow-sm">
      <canvas ref={canvasRef} aria-hidden="true" className="block aspect-[210/297] h-auto w-full" />
      <p className="sr-only">{text}</p>
    </li>
  )
}

// Shows the pages of the exact file the user downloads, so the two can't differ.
export function ResumePreview({ blob, isStale }: { blob: Blob; isStale: boolean }) {
  const [file, setFile] = useState<PDFDocumentProxy | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let isCancelled = false
    let destroy: (() => void) | null = null
    setHasFailed(false)

    async function open() {
      const { openPdf } = await import('../lib/open-pdf')
      const task = await openPdf(blob)
      if (isCancelled) {
        void task.destroy()
        return
      }
      destroy = () => void task.destroy()
      const opened = await task.promise
      if (!isCancelled) setFile(opened)
    }

    open().catch(() => {
      if (!isCancelled) setHasFailed(true)
    })
    return () => {
      isCancelled = true
      destroy?.()
    }
  }, [blob, attempt])

  if (hasFailed) {
    return (
      <ErrorMessage onRetry={() => setAttempt((previous) => previous + 1)} retryLabel="Reload Preview">
        Could not show the preview. You can still download your resume.
      </ErrorMessage>
    )
  }
  if (!file) return <ResumePreviewSkeleton />

  return (
    <ol
      aria-label={`Resume preview, ${file.numPages} ${file.numPages === 1 ? 'page' : 'pages'}`}
      aria-busy={isStale}
      className={cn('flex flex-col gap-4 transition-opacity', isStale && 'opacity-60')}
    >
      {Array.from({ length: file.numPages }, (_, index) => (
        <PreviewPage key={index} file={file} pageNumber={index + 1} />
      ))}
    </ol>
  )
}
