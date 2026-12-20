import Link from 'next/link'
import type { BehaviorJobPick } from '@angkop/shared'
import { MatchScoreBadge } from '@/components/match-score-badge'
import { PopoverClose } from '@/components/ui/popover'

export function TopPickRow({ pick }: { pick: BehaviorJobPick }) {
  const { job, hybridScore, reason } = pick

  return (
    <li>
      <PopoverClose asChild>
        <Link
          href={`/matches/${job.id}`}
          className='flex flex-col gap-2 rounded-lg p-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring'
        >
          <div className='min-w-0'>
            <p className='truncate text-sm font-medium text-foreground'>{job.title}</p>
            <p className='truncate text-xs text-muted-foreground'>{job.company}</p>
          </div>
          <MatchScoreBadge score={hybridScore} />
          <p className='text-xs text-muted-foreground'>{reason}</p>
        </Link>
      </PopoverClose>
    </li>
  )
}
