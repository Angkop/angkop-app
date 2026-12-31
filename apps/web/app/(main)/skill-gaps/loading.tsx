import { PageHeader } from '@/components/page-header'
import { SkillGapsSkeleton } from '@/modules/skill-gaps-page/components/skill-gaps-skeleton'

export default function Loading() {
  return (
    <div>
      <PageHeader
        title="Skill Gap Report"
        description="Skills your saved jobs ask for that your profile doesn't list yet."
      />
      <SkillGapsSkeleton />
    </div>
  )
}
