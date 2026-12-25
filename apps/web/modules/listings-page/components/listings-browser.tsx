'use client'

import { useMemo } from 'react'
import { useQuery } from '@apollo/client/react'
import { SearchX } from 'lucide-react'
import { WORK_SETUP_LABELS, type WorkSetup } from '@angkop/shared'
import { ActiveFilters, type ActiveFilter } from '@/components/common/active-filters'
import { EmptyState } from '@/components/common/empty-state'
import { FilterSelect } from '@/components/common/filter-select'
import { SearchInput } from '@/components/common/form/search-input'
import { PaginationControls } from '@/components/pagination-controls'
import { useSkillSearch } from '@/hooks/use-skill-search'
import { getStoredToken } from '@/lib/auth'
import { SAVED_JOB_IDS_QUERY, type SavedJobIdsQueryResult } from '@/lib/job-matches'
import { useListingsFilters } from '../hooks/use-listings-filters'
import type { ListingsPageResponse } from '../types'
import { ListingRow } from './listing-row'
import { ListingRowsSkeleton } from './listings-skeleton'

const WORK_SETUP_OPTIONS = (Object.keys(WORK_SETUP_LABELS) as WorkSetup[]).map((value) => ({
  value,
  label: WORK_SETUP_LABELS[value]
}))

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
    activeFilters.push({ key: 'q', label: `Search: ${filters.appliedQuery}`, onRemove: () => filters.setDraftQuery('') })
  }
  if (filters.source) {
    activeFilters.push({ key: 'source', label: `Source: ${filters.source}`, onRemove: () => filters.setSource(undefined) })
  }
  if (filters.skill) {
    activeFilters.push({ key: 'skill', label: `Skill: ${filters.skill}`, onRemove: () => filters.setSkill(undefined) })
  }
  if (filters.workSetup) {
    activeFilters.push({
      key: 'workSetup',
      label: `Setup: ${WORK_SETUP_LABELS[filters.workSetup]}`,
      onRemove: () => filters.setWorkSetup(undefined)
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput
            value={filters.draftQuery}
            onValueChange={filters.setDraftQuery}
            placeholder="Search by title or company"
            aria-label="Search by title or company"
            className="w-full sm:w-72"
          />
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Source"
              multiple={false}
              searchable={false}
              options={sourceOptions}
              value={filters.source ? [filters.source] : []}
              onValueChange={(next) => filters.setSource(next[0])}
            />
            <FilterSelect
              label="Skill"
              multiple={false}
              options={skillOptions}
              searchPlaceholder="Search skills"
              emptyMessage="No skills match this search. Try a different word."
              onSearch={skillSearch.search}
              isLoading={skillSearch.isSearching}
              value={filters.skill ? [filters.skill] : []}
              onValueChange={(next) => filters.setSkill(next[0])}
            />
            <FilterSelect
              label="Setup"
              multiple={false}
              searchable={false}
              options={WORK_SETUP_OPTIONS}
              value={filters.workSetup ? [filters.workSetup] : []}
              onValueChange={(next) => filters.setWorkSetup(next[0])}
            />
          </div>
        </div>
        <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
          {listings.total.toLocaleString('en-US')} job{listings.total === 1 ? '' : 's'}
        </p>
      </div>

      <ActiveFilters filters={activeFilters} onClearAll={filters.clearAll} />

      {filters.isPending ? (
        <ListingRowsSkeleton />
      ) : listings.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No jobs match these filters"
          description="Try a different search, source, skill or work setup, or clear the filters to see every job."
        />
      ) : (
        <ul aria-label="Job listings" className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {listings.items.map((listing) => (
            <ListingRow key={listing.id} listing={listing} initiallySaved={savedJobIds.has(listing.id)} />
          ))}
        </ul>
      )}

      <PaginationControls page={filters.page} pageCount={pageCount} onChange={filters.goToPage} />
    </div>
  )
}
