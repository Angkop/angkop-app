import { Skeleton } from '@/components/ui/skeleton'

const STAT_COUNT = 4
const GAP_COUNT = 3

// Mirrors the report: the stat strip, the filter and sort row, then SkillGapCard's heading,
// its two meters and the featured course.
export function SkillGapsSkeleton() {
  return (
    <div className='flex flex-col gap-5'>
      <div className='grid grid-cols-2 divide-y divide-border rounded-lg border border-border sm:flex sm:grid-cols-none sm:divide-x sm:divide-y-0'>
        {Array.from({ length: STAT_COUNT }, (_, index) => (
          <div key={index} className='space-y-2 p-4 sm:flex-1'>
            <Skeleton className='h-3 w-20' />
            <Skeleton className='h-7 w-10' />
            <Skeleton className='h-3 w-28' />
          </div>
        ))}
      </div>

      <div className='flex items-center justify-between gap-3'>
        <Skeleton className='h-8 w-28 rounded-full' />
        <Skeleton className='h-10 w-56 rounded-3xl' />
      </div>

      <div className='flex flex-col gap-3'>
        {Array.from({ length: GAP_COUNT }, (_, gapIndex) => (
          <div key={gapIndex} className='overflow-hidden rounded-lg border border-border'>
            <div className='space-y-4 p-4 sm:p-5'>
              <div className='flex items-center justify-between gap-3'>
                <div className='flex items-center gap-3'>
                  <Skeleton className='h-4 w-5' />
                  <Skeleton className='h-6 w-40' />
                </div>
                <Skeleton className='h-8 w-28' />
              </div>
              <div className='grid gap-4 sm:grid-cols-2'>
                {Array.from({ length: 2 }, (_, meterIndex) => (
                  <div key={meterIndex} className='space-y-2'>
                    <Skeleton className='h-3 w-16' />
                    <Skeleton className='h-4 w-48' />
                  </div>
                ))}
              </div>
            </div>
            <div className='border-t border-border p-4 sm:px-5'>
              <div className='flex items-center gap-4 rounded-lg border border-border p-2.5'>
                <Skeleton className='aspect-video w-28 shrink-0 sm:w-36' />
                <div className='min-w-0 flex-1 space-y-2'>
                  <Skeleton className='h-3 w-14' />
                  <Skeleton className='h-4 w-3/4' />
                  <Skeleton className='h-3 w-1/3' />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
