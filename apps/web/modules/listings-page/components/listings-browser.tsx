'use client'

import { useMemo } from 'react'
import { useQuery } from '@apollo/client/react'
import { SearchX } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { ActiveFilters, type ActiveFilter } from '@/components/common/active-filters'
import { EmptyState } from '@/components/common/empty-state'
import { FilterSelect } from '@/components/common/filter-select'
import { SearchInput } from '@/components/common/form/search-input'
import { LoadingSkeleton } from '@/components/loading-skeleton'
import { PaginationControls } from '@/components/pagination-controls'
import { useSkillSearch } from '@/hooks/use-skill-search'
import { getStoredToken } from '@/lib/auth'
import { SAVED_JOB_IDS_QUERY, type SavedJobIdsQueryResult } from '@/lib/job-matches'
import { useListingsFilters } from '../hooks/use-listings-filters'
import type { ListingsPageResponse } from '../types'
import { ListingRow } from './listing-row'

export function ListingsBrowser({
  listings,
  sources,
  skills,
  pageSize
}: {
  listings: ListingsPageResponse
  sources: string[]
  skills: string[]
  pageSize: number
}) {
  const translate = useTranslations('listings')
  const filters = useListingsFilters()

  // Skipped entirely for anonymous browsing — /listings itself is public, this just adds
  // "which of these are already bookmarked" on top for a signed-in viewer.
  const { data: savedJobIdsData } = useQuery<SavedJobIdsQueryResult>(SAVED_JOB_IDS_QUERY, {
    skip: !getStoredToken()
  })
  const savedJobIds = useMemo(() => new Set(savedJobIdsData?.savedJobIds ?? []), [savedJobIdsData])

  const sourceOptions = useMemo(() => sources.map((name) => ({ value: name, label: name })), [sources])
  // `skills` is only the few most-asked ones the server rendered; the dropdown searches the rest.
  const skillSearch = useSkillSearch({ initialSkills: skills })
  const skillOptions = useMemo(
    () => (skillSearch.searchResults ?? skillSearch.defaultSkills).map((name) => ({ value: name, label: name })),
    [skillSearch.searchResults, skillSearch.defaultSkills]
  )

  const pageCount = Math.max(1, Math.ceil(listings.total / pageSize))

  const activeFilters: ActiveFilter[] = []
  if (filters.appliedQuery) {
    activeFilters.push({ key: 'q', label: translate('activeSearch', { value: filters.appliedQuery }), onRemove: () => filters.setDraftQuery('') })
  }
  if (filters.source) {
    activeFilters.push({ key: 'source', label: translate('activeSource', { value: filters.source }), onRemove: () => filters.setSource(undefined) })
  }
  if (filters.skill) {
    activeFilters.push({ key: 'skill', label: translate('activeSkill', { value: filters.skill }), onRemove: () => filters.setSkill(undefined) })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput
            value={filters.draftQuery}
            onValueChange={filters.setDraftQuery}
            placeholder={translate('searchPlaceholder')}
            aria-label={translate('searchPlaceholder')}
            className="w-full sm:w-64"
          />
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label={translate('sourceFilter')}
              multiple={false}
              options={sourceOptions}
              value={filters.source ? [filters.source] : []}
              onValueChange={(next) => filters.setSource(next[0])}
            />
            <FilterSelect
              label={translate('skillFilter')}
              multiple={false}
              options={skillOptions}
              searchPlaceholder={translate('searchSkills')}
              emptyMessage={translate('noSkillsFound')}
              onSearch={skillSearch.search}
              isLoading={skillSearch.isSearching}
              value={filters.skill ? [filters.skill] : []}
              onValueChange={(next) => filters.setSkill(next[0])}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {translate('jobCount', { count: listings.total })}
        </p>
      </div>

      <ActiveFilters filters={activeFilters} onClearAll={filters.clearAll} />

      {filters.isPending ? (
        <LoadingSkeleton rows={4} heightClassName="h-20" />
      ) : listings.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={translate('noResultsTitle')}
          description={translate('noResultsDescription')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {listings.items.map((listing) => (
            <ListingRow key={listing.id} listing={listing} initiallySaved={savedJobIds.has(listing.id)} />
          ))}
        </div>
      )}

      <PaginationControls page={filters.page} pageCount={pageCount} onChange={filters.goToPage} />
    </div>
  )
}
