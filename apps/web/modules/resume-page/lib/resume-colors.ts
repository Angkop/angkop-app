import type { ResumeColors } from '../types'

// A PDF can't read CSS variables or oklch(), so each token is painted onto one canvas pixel and
// read back as the hex color the browser shows for it.
export function readResumeColors(): ResumeColors {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('This browser could not prepare the resume colors.')
  const rootStyle = getComputedStyle(document.documentElement)

  function hexOf(token: string): string {
    if (!context) return ''
    context.fillStyle = rootStyle.getPropertyValue(token).trim()
    context.fillRect(0, 0, 1, 1)
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data
    return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
  }

  return {
    text: hexOf('--foreground'),
    muted: hexOf('--muted-foreground'),
    accent: hexOf('--primary'),
    line: hexOf('--border'),
    paper: hexOf('--background')
  }
}
