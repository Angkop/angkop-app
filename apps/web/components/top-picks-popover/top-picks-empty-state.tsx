import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import { EmptyState } from '@/components/common/empty-state'
import { buttonVariants } from '@/components/ui/button'
import { PopoverClose } from '@/components/ui/popover'
import { TOP_PICKS_EMPTY_COPY } from '@/constants/top-picks'

export function TopPicksEmptyState({ hasInteractions }: { hasInteractions: boolean }) {
  const { title, description } = hasInteractions
    ? TOP_PICKS_EMPTY_COPY.NO_NEW_PICKS
    : TOP_PICKS_EMPTY_COPY.NO_INTERACTIONS

  return (
    <EmptyState
      icon={Sparkles}
      title={title}
      description={description}
      className='border-0 p-6'
      action={
        <PopoverClose asChild>
          <Link href='/matches' className={buttonVariants({ size: 'sm' })}>
            Browse Matches
          </Link>
        </PopoverClose>
      }
    />
  )
}
