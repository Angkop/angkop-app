import { Skeleton } from '@/components/ui/skeleton'
import { TOP_PICKS_SKELETON_ROW_COUNT } from '@/constants/top-picks'

const SKELETON_ROW_KEYS = Array.from({ length: TOP_PICKS_SKELETON_ROW_COUNT }, (_, index) => index)

export function TopPicksSkeleton() {
  return (
    <ul className='flex flex-col gap-1' aria-label='Loading top picks'>
      {SKELETON_ROW_KEYS.map((key) => (
        <li key={key} className='space-y-2 p-2'>
          <Skeleton className='h-4 w-3/4' />
          <Skeleton className='h-3 w-1/3' />
          <Skeleton className='h-5 w-32 rounded-full' />
          <Skeleton className='h-3 w-1/2' />
        </li>
      ))}
    </ul>
  )
}
