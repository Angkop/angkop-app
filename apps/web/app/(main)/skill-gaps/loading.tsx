import { PageHeader } from '@/components/page-header'
import { SkillGapsSkeleton } from '@/modules/skill-gaps-page/components/skill-gaps-skeleton'

export default function Loading() {
  return (
    <div>
      <PageHeader
        title="Skill Gap Report"
        description="The skills your saved jobs ask for that your profile doesn't list yet, ranked, with free courses to learn each one."
      />
      <SkillGapsSkeleton />
    </div>
  )
}
