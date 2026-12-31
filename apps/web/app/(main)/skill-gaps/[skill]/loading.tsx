import { SkillGapDetailSkeleton } from '@/modules/skill-gap-detail-page/components/skill-gap-detail-skeleton'

export default function Loading() {
  return (
    <div>
      {/* Holds the back link's place. */}
      <div className='mb-6 h-6' />
      <SkillGapDetailSkeleton />
    </div>
  )
}
