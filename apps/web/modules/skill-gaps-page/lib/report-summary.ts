import type { SkillGapJob } from '@angkop/shared'

function count(value: number, noun: string) {
  return `${value} ${noun}${value === 1 ? '' : 's'}`
}

// The report's counts as one sentence under the page title.
export function reportSummary({
  skillCount,
  courseCount,
  savedJobCount,
  selectedJob,
  progress
}: {
  skillCount: number
  courseCount: number
  savedJobCount: number
  selectedJob: SkillGapJob | undefined
  progress: { skillGapsFlagged: number; skillGapsClosed: number } | undefined
}): string {
  const source = selectedJob
    ? `for ${selectedJob.title} at ${selectedJob.company}`
    : `from your ${count(savedJobCount, 'saved job')}`
  const summary = `${count(skillCount, 'skill')} to add ${source}, with ${count(courseCount, 'course')} to learn from.`
  if (!progress || progress.skillGapsClosed === 0) return summary
  return `${summary} You have added ${progress.skillGapsClosed} of ${progress.skillGapsFlagged} so far.`
}
