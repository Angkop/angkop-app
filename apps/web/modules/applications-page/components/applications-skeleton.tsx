import { Skeleton } from '@/components/ui/skeleton'

// Mirrors the page: the funnel strip, the toolbar and four board columns of cards.
export function ApplicationsSkeleton() {
  return (
    <div className='flex flex-col gap-6' aria-hidden='true'>
      <div className='grid grid-cols-2 overflow-hidden rounded-lg border border-border lg:grid-cols-4'>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className='space-y-2 p-4'>
            <Skeleton className='h-3 w-20' />
            <Skeleton className='h-7 w-12' />
            <Skeleton className='h-1.5 w-full' />
            <Skeleton className='h-3 w-32' />
          </div>
        ))}
      </div>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Skeleton className='h-9 w-full sm:w-72' />
        <Skeleton className='h-9 w-36' />
      </div>
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        {Array.from({ length: 4 }, (_, column) => (
          <div key={column} className='space-y-2 rounded-xl border border-border bg-muted/40 p-2.5'>
            <Skeleton className='h-5 w-28' />
            {Array.from({ length: 2 }, (_, card) => (
              <div key={card} className='space-y-2.5 rounded-lg border border-border bg-card p-3'>
                <div className='flex gap-2.5'>
                  <Skeleton className='size-8 rounded-md' />
                  <div className='flex-1 space-y-1.5'>
                    <Skeleton className='h-4 w-4/5' />
                    <Skeleton className='h-3 w-1/2' />
                  </div>
                </div>
                <Skeleton className='h-5 w-24 rounded-full' />
                <Skeleton className='h-1 w-full' />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
