'use client'

import { SearchX } from 'lucide-react'
import { useQuery } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import { EmptyState } from '@/components/common/empty-state'
import { ErrorMessage } from '@/components/error-message'
import { NavLink } from '@/components/nav-link'
import { buttonVariants } from '@/components/ui/button'
import { DASHBOARD_MATCHES_COUNT } from '@/constants/dashboard'
import { DASHBOARD_MATCHES_QUERY } from '../queries'
import type { DashboardMatch, DashboardMatchesQueryResult } from '../types'
import { MatchesSkeleton } from './dashboard-skeleton'
import { MatchLanes } from './match-lanes'
import { NextBestMove } from './next-best-move'
import { useErrorDescription } from '@/hooks/use-error-description'

const NO_MATCHES: DashboardMatch[] = []

// Owns the one jobMatches query that feeds the hero and both lanes, so neither waits on the other
// and they always agree on what the best match is.
export function MatchesRegion() {
  const translate = useTranslations('dashboard')
  const describeError = useErrorDescription()
  const { data, loading, error, refetch } = useQuery<DashboardMatchesQueryResult>(DASHBOARD_MATCHES_QUERY, {
    variables: { pageSize: DASHBOARD_MATCHES_COUNT }
  })

  if (loading && !data) return <MatchesSkeleton />
  if (error && !data) {
    return (
      <ErrorMessage onRetry={refetch} retryLabel={translate('matches.reload')}>
        {translate('matches.loadFailed')} {describeError(error)}
      </ErrorMessage>
    )
  }

  const matches = data?.jobMatches.items ?? NO_MATCHES
  const totalCount = data?.jobMatches.total ?? 0
  const strongMatchCount = data?.jobMatches.strongMatchCount ?? 0

  if (matches.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title={translate('matches.emptyTitle')}
        description={translate('matches.emptyDescription')}
        action={
          <NavLink
            href="/listings"
            pendingLabel={translate('loadingListings')}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            {translate('matches.browseListings')}
          </NavLink>
        }
      />
    )
  }

  return (
    <div className="space-y-12">
      <NextBestMove match={matches[0]} />

      {/* The hero already shows the best match, so the lanes start after it. */}
      <MatchLanes
        matches={matches.slice(1)}
        totalCount={totalCount}
        strongMatchCount={strongMatchCount}
      />
    </div>
  )
}
