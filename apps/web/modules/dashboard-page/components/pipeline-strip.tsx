'use client'

import { ArrowRight, ClipboardList } from 'lucide-react'
import { useQuery } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import { EmptyState } from '@/components/common/empty-state'
import { ErrorMessage } from '@/components/error-message'
import { NavLink } from '@/components/nav-link'
import { buttonVariants } from '@/components/ui/button'
import { DASHBOARD_PIPELINE_QUERY } from '../queries'
import type { DashboardPipelineQueryResult } from '../types'
import { PipelineSkeleton } from './dashboard-skeleton'
import { PipelineFlow } from './pipeline-flow'
import { Heading } from '@/components/common/typography'
import { useErrorDescription } from '@/hooks/use-error-description'

// Fetches the per-status counts (the server returns them in pipeline order) and hands them to
// PipelineFlow to draw.
export function PipelineStrip() {
  const translate = useTranslations('dashboard')
  const describeError = useErrorDescription()
  // Cached numbers show immediately and are refreshed in the background, since a status
  // changed on the Applications page should be reflected when the seeker comes back here.
  const { data, error, refetch } = useQuery<DashboardPipelineQueryResult>(DASHBOARD_PIPELINE_QUERY, {
    fetchPolicy: 'cache-and-network'
  })

  if (!data && !error) return <PipelineSkeleton />
  if (!data) {
    return (
      <ErrorMessage onRetry={refetch} retryLabel={translate('pipeline.reload')}>
        {translate('pipeline.loadFailed')} {describeError(error)}
      </ErrorMessage>
    )
  }

  const { total, statusCounts } = data.savedJobStats

  return (
    <section aria-labelledby="pipeline-heading">
      <div className="mb-3 flex items-center justify-between">
        <Heading id="pipeline-heading">{translate('pipeline.heading')}</Heading>
        {total > 0 ? (
          <NavLink
            href="/applications"
            pendingLabel={translate('loadingApplications')}
            className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            {translate('pipeline.viewApplications')}
            <ArrowRight className="size-3.5" />
          </NavLink>
        ) : null}
      </div>

      {total === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={translate('pipeline.emptyTitle')}
          description={translate('pipeline.emptyDescription')}
          action={
            <NavLink
              href="/matches"
              pendingLabel={translate('loadingMatches')}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              {translate('pipeline.viewMatches')}
            </NavLink>
          }
        />
      ) : (
        <PipelineFlow statusCounts={statusCounts} />
      )}
    </section>
  )
}
