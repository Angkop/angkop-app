'use client'

import { useMemo } from 'react'
import { SearchX } from 'lucide-react'
import { ActiveFilters, type ActiveFilter } from '@/components/common/active-filters'
import { EmptyState } from '@/components/common/empty-state'
import { FilterSelect } from '@/components/common/filter-select'
import { SearchInput } from '@/components/common/form/search-input'
import { MatchCard } from '@/components/match-card'
import { MatchGrid } from '@/components/match-grid'
import { NavLink } from '@/components/nav-link'
import { PaginationControls } from '@/components/pagination-controls'
import { Button, buttonVariants } from '@/components/ui/button'
import type { JobMatchSummary } from '../types'
import { MatchCardSkeleton, MatchesGridSkeleton } from './all-matches-skeleton'

export function MatchesBrowser({
  items,
  total,
  page,
  pageSize,
  query,
  appliedQuery,
  skill,
  skills,
  skillSearchResults,
  isSearchingSkills,
  isLoading,
  pendingSlots,
  onQueryChange,
  onSkillChange,
  onSearchSkills,
  onPageChange,
  onClearFilters,
  onSave,
  onDismiss,
  savingJobIds,
  dismissingJobIds
}: {
  items: JobMatchSummary[]
  total: number
  page: number
  pageSize: number
  // What is typed in the search box, and what the list is currently searched by.
  query: string
  appliedQuery: string
  // The picked skill, or an empty string for every skill.
  skill: string
  skills: string[]
  // Skills matching what was typed in the skill filter's search, or null while nothing is searched.
  skillSearchResults: string[] | null
  isSearchingSkills: boolean
  isLoading: boolean
  // Jobs just saved or dismissed whose replacements are still loading, one empty cell each.
  pendingSlots: number
  onQueryChange: (value: string) => void
  onSkillChange: (value: string | undefined) => void
  onSearchSkills: (query: string) => void
  onPageChange: (page: number) => void
  onClearFilters: () => void
  onSave: (jobId: string) => void
  onDismiss: (jobId: string) => Promise<boolean>
  savingJobIds: Set<string>
  dismissingJobIds: Set<string>
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const hasFilters = Boolean(appliedQuery) || Boolean(skill)
  const skillOptions = useMemo(
    () => (skillSearchResults ?? skills).map((name) => ({ value: name, label: name })),
    [skillSearchResults, skills]
  )

  const activeFilters: ActiveFilter[] = []
  if (appliedQuery) {
    activeFilters.push({ key: 'q', label: `Search: ${appliedQuery}`, onRemove: () => onQueryChange('') })
  }
  if (skill) activeFilters.push({ key: 'skill', label: `Skill: ${skill}`, onRemove: () => onSkillChange(undefined) })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchInput
              value={query}
              onValueChange={onQueryChange}
              placeholder="Search by title, company, or skill"
              aria-label="Search matches"
              className="w-full sm:w-80"
            />
            <FilterSelect
              label="Skill"
              multiple={false}
              options={skillOptions}
              value={skill ? [skill] : []}
              onValueChange={(next) => onSkillChange(next[0])}
              searchPlaceholder="Search skills"
              emptyMessage="No skills match this search. Try a different word."
              onSearch={onSearchSkills}
              isLoading={isSearchingSkills}
            />
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {total} match{total === 1 ? '' : 'es'}
          </p>
        </div>
        <ActiveFilters filters={activeFilters} onClearAll={onClearFilters} />
      </div>

      {isLoading ? (
        <MatchesGridSkeleton />
      ) : items.length === 0 && pendingSlots === 0 ? (
        <EmptyState
          icon={SearchX}
          title={hasFilters ? 'No matches for these filters' : 'No job matches yet'}
          description={
            hasFilters
              ? 'Try a different search or skill, or clear the filters to see every match.'
              : 'New postings are added regularly. Browse the listings now, or add skills to your profile so more jobs can be matched.'
          }
          action={
            hasFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
                Clear Filters
              </Button>
            ) : (
              <NavLink
                href="/listings"
                pendingLabel="Loading listings…"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Browse Listings
              </NavLink>
            )
          }
        />
      ) : (
        <>
          <MatchGrid>
            {items.map((match) => (
              <MatchCard
                key={match.job.id}
                job={match.job}
                score={match.hybridScore}
                onSave={onSave}
                onDismiss={onDismiss}
                isSaving={savingJobIds.has(match.job.id)}
                isDismissing={dismissingJobIds.has(match.job.id)}
              />
            ))}
            {Array.from({ length: pendingSlots }, (_, index) => (
              <MatchCardSkeleton key={`pending-${index}`} />
            ))}
          </MatchGrid>

          <PaginationControls page={page} pageCount={pageCount} onChange={onPageChange} />
        </>
      )}
    </div>
  )
}
