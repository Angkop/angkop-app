import type { Course, SkillGap, SkillGapExplanation, SkillGapPage } from '@angkop/shared'

export type SkillGapsQueryResult = {
  skillGaps: SkillGapPage
  savedJobCount: number
}

export type SkillGapsProgressQueryResult = {
  journey: { skillGapsFlagged: number; skillGapsClosed: number }
}

// The course open in the side sheet, with the gap it was recommended for.
export type SelectedCourse = {
  gap: SkillGap
  course: Course
}

export type SkillGapExplanationsQueryResult = {
  skillGapExplanations: SkillGapExplanation[]
}

export type ExplainSkillGapMutationResult = {
  explainSkillGap: SkillGapExplanation
}
