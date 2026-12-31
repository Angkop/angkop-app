import { Skeleton } from '@/components/ui/skeleton'

const COURSE_COUNT = 3

// Mirrors SkillGapDetailPage: the title and its actions, the two facts, then the courses.
export function SkillGapDetailSkeleton() {
  return (
    <div>
      <div className='mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-8'>
        <Skeleton className='h-9 w-56' />
        <Skeleton className='h-9 w-72 max-w-full' />
      </div>
      <div className='grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16'>
        <div className='space-y-10'>
          {Array.from({ length: 2 }, (_, index) => (
            <div key={index} className='space-y-3'>
              <Skeleton className='h-5 w-32' />
              <Skeleton className='h-4 w-48' />
              <Skeleton className='h-4 w-full' />
            </div>
          ))}
        </div>
        <div className='space-y-4'>
          <Skeleton className='h-5 w-32' />
          {Array.from({ length: COURSE_COUNT }, (_, index) => (
            <div key={index} className='flex items-start gap-4 py-4'>
              <Skeleton className='aspect-video w-24 shrink-0 sm:w-32' />
              <div className='min-w-0 flex-1 space-y-2'>
                <Skeleton className='h-4 w-3/4' />
                <Skeleton className='h-3 w-1/3' />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
