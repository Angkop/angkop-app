'use client'

import { useQuery } from '@apollo/client/react'
import { ErrorMessage } from '@/components/error-message'
import { TOP_BEHAVIOR_JOBS_QUERY, type TopBehaviorJobsQueryResult } from '@/lib/top-behavior-jobs'
import { TopPickRow } from './top-pick-row'
import { TopPicksEmptyState } from './top-picks-empty-state'
import { TopPicksPanel } from './top-picks-panel'
import { TopPicksSkeleton } from './top-picks-skeleton'

export function TopPicksContent() {
  // cache-and-network: the extension logs views and applications outside this app's cache, so a
  // cached list is shown at once and then refreshed from the server.
  const { data, error, refetch } = useQuery<TopBehaviorJobsQueryResult>(TOP_BEHAVIOR_JOBS_QUERY, {
    fetchPolicy: 'cache-and-network'
  })
  const topBehaviorJobs = data?.topBehaviorJobs

  if (!topBehaviorJobs && error) {
    return (
      <TopPicksPanel>
        <div className='p-2'>
          <ErrorMessage onRetry={refetch} retryLabel='Reload Top Picks'>
            Could not load your top picks.
          </ErrorMessage>
        </div>
      </TopPicksPanel>
    )
  }

  if (!topBehaviorJobs) {
    return (
      <TopPicksPanel>
        <TopPicksSkeleton />
      </TopPicksPanel>
    )
  }

  const { items, hasInteractions } = topBehaviorJobs

  if (items.length === 0) {
    return (
      <TopPicksPanel>
        <TopPicksEmptyState hasInteractions={hasInteractions} />
      </TopPicksPanel>
    )
  }

  return (
    <TopPicksPanel>
      <ul className='flex flex-col gap-1'>
        {items.map((pick) => (
          <TopPickRow key={pick.job.id} pick={pick} />
        ))}
      </ul>
    </TopPicksPanel>
  )
}
