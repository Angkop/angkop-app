import type { SkillGap } from '@angkop/shared'
import { FAMILIARITY_THRESHOLDS } from '../constants'

export type Familiarity = {
  // Segments filled on the three-step meter: 3 is a strong head start, 1 is a fresh start.
  level: 1 | 2 | 3
  label: string
}

// Reads the server's confidence as returned (no rescaling) and names the band it falls in.
export function familiarityOf(gap: Pick<SkillGap, 'confidence' | 'closestUserSkill'>): Familiarity {
  const closest = gap.closestUserSkill
  if (closest && gap.confidence < FAMILIARITY_THRESHOLDS.CLOSE) {
    return { level: 3, label: `Close to ${closest}` }
  }
  if (closest && gap.confidence < FAMILIARITY_THRESHOLDS.SOME) {
    return { level: 2, label: `Some overlap with ${closest}` }
  }
  return { level: 1, label: 'New to you' }
}
