import { useTranslations } from 'next-intl'
import { StatStrip } from '@/components/stat-strip'

type SavedJobStats = {
  total: number
  inProgress: number
  upcomingInterviews: number
  successful: number
}

export function ApplicationStatsRow({ stats }: { stats: SavedJobStats }) {
  const translate = useTranslations('applications.stats')

  return (
    <StatStrip
      items={[
        { label: translate('total'), value: stats.total, caption: translate('totalCaption') },
        { label: translate('inProgress'), value: stats.inProgress, caption: translate('inProgressCaption') },
        { label: translate('interviews'), value: stats.upcomingInterviews, caption: translate('interviewsCaption') },
        { label: translate('successful'), value: stats.successful, caption: translate('successfulCaption') }
      ]}
    />
  )
}
