import { useUrlFilters } from '@/hooks/use-url-filters'

const FILTER_KEYS = ['skill']

// Search and skill for the matches page. Both live in the URL; the skill applies as soon as it is
// picked and the search after a pause in typing.
export function useMatchFilters() {
  const filters = useUrlFilters()

  return {
    page: filters.page,
    appliedQuery: filters.appliedSearch,
    draftQuery: filters.draftSearch,
    setDraftQuery: filters.setDraftSearch,
    skill: filters.getParam('skill') ?? '',
    selectSkill: (next: string | undefined) => filters.setFilter('skill', next),
    clearAll: () => filters.clearFilters(FILTER_KEYS),
    goToPage: filters.goToPage
  }
}
