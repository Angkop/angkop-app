import { Skeleton } from '@/components/ui/skeleton'
import { LOADING_DAYS, LOADING_ROWS } from '../constants'

// Mirrors ActivityChangelog: a date and count box on the left, a summary, chips and event rows
// on the right of the timeline line.
export function HistoryRowsSkeleton() {
  return (
    <div className='flex flex-col' aria-hidden>
      {Array.from({ length: LOADING_DAYS }, (_, dayIndex) => (
        <div key={dayIndex} className='flex flex-col gap-y-4 md:flex-row'>
          <div className='flex shrink-0 items-center gap-3 md:block md:w-40'>
            <Skeleton className='h-4 w-24 md:mb-3' />
            <Skeleton className='size-10' />
          </div>
          <div className='flex flex-1 flex-col gap-4 pb-10 md:border-l md:border-border md:pl-8'>
            <Skeleton className='h-6 w-64 max-w-full' />
            <div className='flex gap-2'>
              <Skeleton className='h-6 w-20 rounded-full' />
              <Skeleton className='h-6 w-20 rounded-full' />
            </div>
            <div className='flex flex-col gap-3'>
              {Array.from({ length: LOADING_ROWS }, (_, rowIndex) => (
                <div key={rowIndex} className='flex items-center gap-3'>
                  <Skeleton className='size-7 shrink-0' />
                  <div className='flex-1 space-y-1.5'>
                    <Skeleton className='h-4 w-56 max-w-full' />
                    <Skeleton className='h-3 w-32' />
                  </div>
                  <Skeleton className='h-3 w-14' />
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function JourneySkeleton() {
  return (
    <div className='flex flex-col gap-4' aria-hidden>
      <Skeleton className='h-24 w-full' />
      <div className='flex flex-col gap-3'>
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className='flex gap-3'>
            <Skeleton className='size-9 shrink-0' />
            <div className='flex-1 space-y-2'>
              <Skeleton className='h-4 w-48' />
              <Skeleton className='h-3 w-32' />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function HistorySkeleton() {
  return (
    <div className='flex flex-col gap-10'>
      <JourneySkeleton />
      <HistoryRowsSkeleton />
    </div>
  )
}
