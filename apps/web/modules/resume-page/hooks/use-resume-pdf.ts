import { useCallback, useEffect, useState } from 'react'
import type { ResumeContent, ResumeFormat } from '../types'

// Lets a run of quick checkbox clicks settle into one redraw.
const REDRAW_DELAY_MS = 150

type RenderedResume = { blob: Blob; content: ResumeContent; format: ResumeFormat }

// Draws the resume in the browser whenever its content or format changes. The previous file
// stays available (isStale) until the next one is ready, so switching format doesn't blank the page.
export function useResumePdf(content: ResumeContent | null, format: ResumeFormat) {
  const [rendered, setRendered] = useState<RenderedResume | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!content) return
    let isCancelled = false
    setError(null)

    async function render(source: ResumeContent) {
      try {
        // The PDF library is large, so it only loads once there is a resume to draw.
        const { renderResumePdf } = await import('../lib/render-resume-pdf')
        const blob = await renderResumePdf(source, format)
        if (!isCancelled) setRendered({ blob, content: source, format })
      } catch (caught) {
        if (!isCancelled) setError(caught instanceof Error ? caught : new Error('The PDF could not be created.'))
      }
    }

    const timer = setTimeout(() => void render(content), REDRAW_DELAY_MS)
    return () => {
      clearTimeout(timer)
      isCancelled = true
    }
  }, [content, format, attempt])

  const retry = useCallback(() => setAttempt((previous) => previous + 1), [])

  return {
    blob: rendered?.blob ?? null,
    isStale: rendered !== null && (rendered.content !== content || rendered.format !== format),
    error,
    retry
  }
}
