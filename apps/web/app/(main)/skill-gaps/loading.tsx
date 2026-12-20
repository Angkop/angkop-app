import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/page-header'
import { SkillGapsSkeleton } from '@/modules/skill-gaps-page/components/skill-gaps-skeleton'

export default function Loading() {
  const translate = useTranslations('skillGaps')

  return (
    <div>
      <PageHeader
        title={translate('title')}
        description={translate('description')}
      />
      <SkillGapsSkeleton />
    </div>
  )
}
