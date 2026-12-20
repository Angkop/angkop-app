'use client'

import { useMemo } from 'react'
import { SearchX } from 'lucide-react'
import { useTranslations } from 'next-intl'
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
  const translate = useTranslations('matches.all')
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const hasFilters = Boolean(appliedQuery) || Boolean(skill)
  const skillOptions = useMemo(
    () => (skillSearchResults ?? skills).map((name) => ({ value: name, label: name })),
    [skillSearchResults, skills]
  )

  const activeFilters: ActiveFilter[] = []
  if (appliedQuery) {
    activeFilters.push({ key: 'q', label: translate('activeSearch', { value: appliedQuery }), onRemove: () => onQueryChange('') })
  }
  if (skill) activeFilters.push({ key: 'skill', label: translate('activeSkill', { value: skill }), onRemove: () => onSkillChange(undefined) })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchInput
              value={query}
              onValueChange={onQueryChange}
              placeholder={translate('searchPlaceholder')}
              aria-label={translate('searchLabel')}
              className="w-full sm:w-80"
            />
            <FilterSelect
              label={translate('skillFilter')}
              multiple={false}
              options={skillOptions}
              value={skill ? [skill] : []}
              onValueChange={(next) => onSkillChange(next[0])}
              searchPlaceholder={translate('searchSkills')}
              emptyMessage={translate('noSkillsFound')}
              onSearch={onSearchSkills}
              isLoading={isSearchingSkills}
            />
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {translate('matchCount', { count: total })}
          </p>
        </div>
        <ActiveFilters filters={activeFilters} onClearAll={onClearFilters} />
      </div>

      {isLoading ? (
        <MatchesGridSkeleton />
      ) : items.length === 0 && pendingSlots === 0 ? (
        <EmptyState
          icon={SearchX}
          title={hasFilters ? translate('noFilteredTitle') : translate('emptyTitle')}
          description={
            hasFilters
              ? translate('noFilteredDescription')
              : translate('emptyDescription')
          }
          action={
            hasFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
                {translate('clearFilters')}
              </Button>
            ) : (
              <NavLink
                href="/listings"
                pendingLabel={translate('loadingListings')}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                {translate('browseListings')}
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
