import { Skeleton } from '@/components/ui/skeleton'
import { RESUME_FORMATS } from '../constants'
import { ResumeLayout } from './resume-layout'

const PLACEHOLDER_SECTIONS = ['first', 'second', 'third', 'fourth']

export function ResumePreviewSkeleton() {
  return (
    <div className="aspect-[210/297] w-full overflow-hidden rounded-md border border-border p-[8%]" aria-hidden="true">
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="mt-2 h-4 w-1/3" />
      {PLACEHOLDER_SECTIONS.map((section) => (
        <div key={section} className="mt-8 space-y-2">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
        </div>
      ))}
    </div>
  )
}

export function ResumeSkeleton() {
  return (
    <ResumeLayout
      controls={
        <div className="grid gap-3" aria-hidden="true">
          {RESUME_FORMATS.map((format) => (
            <div key={format.value} className="flex gap-3 rounded-lg border border-border p-4">
              <Skeleton className="size-[18px] shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
      }
      preview={<ResumePreviewSkeleton />}
    />
  )
}
