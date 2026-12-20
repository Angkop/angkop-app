import type { ReactNode } from 'react'

export function TopPicksPanel({ children }: { children: ReactNode }) {
  return (
    <div className='flex flex-col'>
      <div className='border-b border-border px-4 py-3'>
        <p className='text-sm font-medium text-foreground'>Your top picks</p>
        <p className='text-xs text-muted-foreground'>Ranked from the jobs you view, save and apply to.</p>
      </div>
      <div className='max-h-[min(28rem,70vh)] overflow-y-auto p-2'>{children}</div>
    </div>
  )
}
