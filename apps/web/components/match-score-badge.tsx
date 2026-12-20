import { getMatchLabel } from '@angkop/shared'
import { useFormatter, useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { formatMatchPercent } from '@/lib/format'

export function variantForScore(score: number): 'strong' | 'partial' | 'weak' {
  const label = getMatchLabel(score)
  if (label === 'Strong Match') return 'strong'
  if (label === 'Partial Match') return 'partial'
  return 'weak'
}

export function MatchScoreBadge({ score }: { score: number }) {
  const translate = useTranslations('options.matchLabels')
  const formatter = useFormatter()
  const variant = variantForScore(score)

  return (
    <div className='flex items-center gap-2'>
      <Badge variant={variant} className='font-display tabular-nums'>
        {formatMatchPercent(formatter, score)}
      </Badge>
      <span className='text-sm text-muted-foreground'>{translate(variant)}</span>
    </div>
  )
}
