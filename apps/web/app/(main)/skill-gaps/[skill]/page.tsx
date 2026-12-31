import { SkillGapDetailPage } from '@/modules/skill-gap-detail-page/skill-gap-detail-page'

export default async function SkillGapDetail({ params }: { params: Promise<{ skill: string }> }) {
  const { skill } = await params
  // Route params arrive still encoded ("C%23", "CI%2FCD").
  return <SkillGapDetailPage skill={decodeURIComponent(skill)} />
}
