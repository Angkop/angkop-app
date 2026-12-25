import { useUrlFilters } from '@/hooks/use-url-filters'
import { isWorkSetup } from '../utils'

const FILTER_KEYS = ['source', 'skill', 'workSetup']

// Title search, source, skill and work setup for the listings page. Each applies as soon as it changes (the
// search after a pause in typing), and all of them live in the URL.
export function useListingsFilters() {
  const filters = useUrlFilters()
  const source = filters.getParam('source') ?? ''
  const skill = filters.getParam('skill') ?? ''
  const workSetupParam = filters.getParam('workSetup')
  const workSetup = isWorkSetup(workSetupParam) ? workSetupParam : undefined

  return {
    page: filters.page,
    appliedQuery: filters.appliedSearch,
    draftQuery: filters.draftSearch,
    setDraftQuery: filters.setDraftSearch,
    source,
    setSource: (next: string | undefined) => filters.setFilter('source', next),
    skill,
    setSkill: (next: string | undefined) => filters.setFilter('skill', next),
    workSetup,
    setWorkSetup: (next: string | undefined) => filters.setFilter('workSetup', next),
    clearAll: () => filters.clearFilters(FILTER_KEYS),
    goToPage: filters.goToPage,
    isPending: filters.isPending
  }
}
