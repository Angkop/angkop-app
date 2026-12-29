import type { ReactNode } from 'react'

// Controls beside the page on wide screens (scrolling on their own when long), above it on phones.
export function ResumeLayout({ controls, preview }: { controls: ReactNode; preview: ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
      <div className="min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">{controls}</div>
      <div className="min-w-0">{preview}</div>
    </div>
  )
}
