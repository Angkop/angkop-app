import type { SkillGap, SkillGapPage } from '@angkop/shared'

// A row in the report's list. Courses load on the skill's own page.
export type SkillGapListItem = Omit<SkillGap, 'courses'>

export type SkillGapsQueryResult = {
  skillGaps: Omit<SkillGapPage, 'items'> & { items: SkillGapListItem[] }
  savedJobCount: number
}

export type SkillGapsProgressQueryResult = {
  journey: { skillGapsFlagged: number; skillGapsClosed: number }
}
