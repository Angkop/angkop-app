import { PageHeader } from '@/components/page-header'
import { SkillGapsSkeleton } from '@/modules/skill-gaps-page/components/skill-gaps-skeleton'

export default function Loading() {
  return (
    <div>
      <PageHeader
        title="Skill Gap Report"
        description="See which skills to add for your saved jobs, and the courses that can help you build them."
      />
      <SkillGapsSkeleton />
    </div>
  )
}
