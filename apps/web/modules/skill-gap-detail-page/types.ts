import type { Course, SkillGap, SkillGapExplanation } from '@angkop/shared'

export type SkillGapQueryResult = {
  // Null when the skill isn't a gap (any more).
  skillGap: SkillGap | null
  savedJobCount: number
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
