import type { SkillGap } from '@angkop/shared'
import { cn } from '@/lib/utils'
import { familiarityOf } from '../lib/familiarity'

const SEGMENTS = [1, 2, 3] as const

// How much of a head start the user's own skills give, as three segments plus a text label so
// the meaning never rests on the fill alone.
export function FamiliarityMeter({ gap }: { gap: Pick<SkillGap, 'confidence' | 'closestUserSkill'> }) {
  const familiarity = familiarityOf(gap)

  return (
    <div className='flex items-center gap-2.5'>
      <div className='flex shrink-0 gap-1' aria-hidden='true'>
        {SEGMENTS.map((segment) => (
          <span
            key={segment}
            className={cn('h-1.5 w-5 rounded-full', segment <= familiarity.level ? 'bg-primary' : 'bg-muted')}
          />
        ))}
      </div>
      <p className='min-w-0 text-sm text-foreground'>{familiarity.label}</p>
    </div>
  )
}
