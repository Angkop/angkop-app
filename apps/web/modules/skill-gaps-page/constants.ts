import type { SkillGapSort } from '@angkop/shared'

export const PAGE_SIZE = 10

export const DEFAULT_SORT: SkillGapSort = 'MOST_NEEDED'

export const SORT_OPTIONS: { value: SkillGapSort; label: string }[] = [
  { value: 'MOST_NEEDED', label: 'Most needed' },
  { value: 'LEAST_FAMILIAR', label: 'Least familiar' }
]

export function isSkillGapSort(value: string | null): value is SkillGapSort {
  return SORT_OPTIONS.some((option) => option.value === value)
}

// Bands over the server's `confidence` (1 - similarity to the user's closest skill). Every gap is
// already past the ML service's similarity threshold (0.5), so confidence starts at 0.5.
// Below CLOSE the user's closest skill is a real head start; below SOME it overlaps a little.
export const FAMILIARITY_THRESHOLDS = {
  CLOSE: 0.6,
  SOME: 0.75
} as const

// The demand meter's segment cap: one per saved job until there are more saved jobs than this.
export const MAX_DEMAND_SEGMENTS = 8
