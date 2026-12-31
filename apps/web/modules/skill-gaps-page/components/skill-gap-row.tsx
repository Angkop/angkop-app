import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Numeral } from '@/components/common/typography'
import { familiarityOf } from '../lib/familiarity'
import type { SkillGapListItem } from '../types'

// The skeleton uses these too, so nothing moves when the list loads. Two columns keep each skill's
// details next to its name instead of stretched across the page.
export const GAP_LIST_CLASS_NAME = 'grid border-t border-border md:grid-cols-2 md:gap-x-12'
export const GAP_ROW_CLASS_NAME = 'flex h-full items-center gap-4 border-b border-border py-4'

// One skill in the report. The whole row opens the skill's own page.
export function SkillGapRow({
  gap,
  rank,
  savedJobCount
}: {
  gap: SkillGapListItem
  rank: number
  savedJobCount: number
}) {
  const familiarity = familiarityOf(gap)

  return (
    <li>
      <Link
        href={`/skill-gaps/${encodeURIComponent(gap.skill)}`}
        className={`group ${GAP_ROW_CLASS_NAME} focus-visible:outline-2 focus-visible:outline-primary`}
      >
        <Numeral className='w-5 shrink-0 text-muted-foreground'>{rank}</Numeral>
        <span className='min-w-0 flex-1'>
          <span className='block text-base font-medium break-words text-foreground group-hover:text-primary'>
            Add {gap.skill}
          </span>
          <span className='block text-sm text-muted-foreground'>
            Needed by {gap.jobs.length} of {savedJobCount} saved {savedJobCount === 1 ? 'job' : 'jobs'}
          </span>
        </span>
        {/* Only a real head start is worth pointing out; "New to you" would repeat on most rows. */}
        {familiarity.level > 1 ? (
          <span className='max-w-36 shrink-0 text-right text-xs font-medium text-primary'>{familiarity.label}</span>
        ) : null}
        <ChevronRight className='size-4 shrink-0 text-muted-foreground group-hover:text-primary' />
      </Link>
    </li>
  )
}
