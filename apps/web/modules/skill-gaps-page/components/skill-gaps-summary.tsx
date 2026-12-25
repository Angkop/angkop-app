import { StatStrip } from '@/components/stat-strip'

export function SkillGapsSummary({
  skillCount,
  savedJobCount,
  jobsWithGapsCount,
  courseCount,
  progress,
  isFiltered
}: {
  skillCount: number
  savedJobCount: number
  jobsWithGapsCount: number
  courseCount: number
  progress: { skillGapsFlagged: number; skillGapsClosed: number } | null
  isFiltered: boolean
}) {
  return (
    <StatStrip
      items={[
        {
          label: 'Skills to add',
          value: skillCount,
          caption: isFiltered ? 'For the selected job' : 'Across your saved jobs'
        },
        {
          label: 'Saved jobs analyzed',
          value: savedJobCount,
          caption: `${jobsWithGapsCount} ask for skills you don't list`
        },
        {
          label: 'Courses found',
          value: courseCount,
          caption: 'Free courses and open textbooks'
        },
        {
          label: 'Skills added',
          value: progress ? progress.skillGapsClosed : '–',
          caption: progress ? `Of ${progress.skillGapsFlagged} flagged so far` : 'Since your first report'
        }
      ]}
    />
  )
}
