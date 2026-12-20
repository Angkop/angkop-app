import { Skeleton } from '@/components/ui/skeleton'
import { LOADING_ROWS } from '../constants'

export function HistoryRowsSkeleton() {
  return (
    <div className='flex flex-col gap-3' aria-hidden>
      {Array.from({ length: LOADING_ROWS }, (_, index) => (
        <Skeleton key={index} className='h-14 w-full' />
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
