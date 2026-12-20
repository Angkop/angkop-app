'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useQuery } from '@apollo/client/react'
import { History, SearchX } from 'lucide-react'
import { INTERACTION_EVENT_TYPES } from '@angkop/shared'
import { useTranslations } from 'next-intl'
import { EmptyState } from '@/components/common/empty-state'
import { FilterSelect } from '@/components/common/filter-select'
import { ErrorMessage } from '@/components/error-message'
import { NavLink } from '@/components/nav-link'
import { PageHeader } from '@/components/page-header'
import { PaginationControls } from '@/components/pagination-controls'
import { buttonVariants } from '@/components/ui/button'
import { HistoryList } from './components/history-list'
import { HistoryRowsSkeleton, JourneySkeleton } from './components/history-skeleton'
import { JourneyRoadmap } from './components/journey-roadmap'
import { PAGE_SIZE } from './constants'
import { useHistoryFilters } from './hooks/use-history-filters'
import { INTERACTION_HISTORY_QUERY, JOURNEY_QUERY } from './queries'
import type { InteractionHistoryQueryResult, JourneyQueryResult } from './types'
import { useErrorDescription } from '@/hooks/use-error-description'

export function HistoryPage() {
  const translate = useTranslations()
  const describeError = useErrorDescription()
  const filters = useHistoryFilters()
  const activityRef = useRef<HTMLElement>(null)

  // Set when a filter or page is picked; the scroll waits for the new rows (see the effect below).
  // Only read in event handlers and that effect, never in render, so a ref is enough.
  const isScrollPending = useRef(false)

  function requestScrollToActivity() {
    isScrollPending.current = true
  }

  // cache-and-network: views, saves and dismissals happen on other pages, so a cached copy here
  // would miss them until a hard refresh.
  const history = useQuery<InteractionHistoryQueryResult>(INTERACTION_HISTORY_QUERY, {
    variables: { page: filters.page, pageSize: PAGE_SIZE, eventType: filters.eventType ?? undefined },
    fetchPolicy: 'cache-and-network'
  })
  const journey = useQuery<JourneyQueryResult>(JOURNEY_QUERY, { fetchPolicy: 'cache-and-network' })

  // A new filter or page replaces the whole list, so the view moves to the top of it. It waits for
  // the new rows: scrolling while the list is still loading stops short, because the page is not
  // yet tall enough to scroll that far.
  useEffect(() => {
    if (!isScrollPending.current || !history.data) return
    isScrollPending.current = false
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // After the browser has laid out the new rows.
    requestAnimationFrame(() => {
      activityRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' })
    })
  }, [history.data])

  const eventTypeOptions = useMemo(
    () =>
      INTERACTION_EVENT_TYPES.map((eventType) => ({
        value: eventType,
        label: translate(`options.interactionEvents.${eventType}`)
      })),
    [translate]
  )

  const items = history.data?.interactionHistory.items ?? []
  const total = history.data?.interactionHistory.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div>
      <PageHeader title={translate('history.title')} description={translate('history.description')} />

      <section aria-labelledby='journey-heading' className='mb-10'>
        <h2 id='journey-heading' className='mb-4 text-sm font-semibold text-foreground'>
          {translate('history.journeyHeading')}
        </h2>
        {journey.loading && !journey.data ? (
          <JourneySkeleton />
        ) : journey.error ? (
          <ErrorMessage onRetry={journey.refetch} retryLabel={translate('history.reloadJourney')}>
            {translate('history.journeyLoadFailed')} {describeError(journey.error)}
          </ErrorMessage>
        ) : journey.data ? (
          <JourneyRoadmap journey={journey.data.journey} applications={journey.data.savedJobStats} />
        ) : null}
      </section>

      <section ref={activityRef} aria-labelledby='activity-heading' className='flex scroll-mt-20 flex-col gap-4'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='flex items-center gap-3'>
            <h2 id='activity-heading' className='text-sm font-semibold text-foreground'>
              {translate('history.activityHeading')}
            </h2>
            <FilterSelect
              label={translate('history.activityType')}
              multiple={false}
              options={eventTypeOptions}
              value={filters.eventType ? [filters.eventType] : []}
              onValueChange={(next) => {
                const picked = INTERACTION_EVENT_TYPES.find((eventType) => eventType === next[0])
                filters.selectEventType(picked ?? null)
                requestScrollToActivity()
              }}
            />
          </div>
          {history.data ? (
            <p className='text-xs text-muted-foreground' aria-live='polite'>
              {translate('history.eventCount', { count: total })}
            </p>
          ) : null}
        </div>

        {history.loading && !history.data ? (
          <HistoryRowsSkeleton />
        ) : history.error ? (
          <ErrorMessage onRetry={history.refetch} retryLabel={translate('history.reloadHistory')}>
            {translate('history.historyLoadFailed')} {describeError(history.error)}
          </ErrorMessage>
        ) : items.length === 0 ? (
          filters.eventType ? (
            <EmptyState
              icon={SearchX}
              title={translate(`history.noFilteredTitle.${filters.eventType}`)}
              description={translate('history.noFilteredDescription')}
            />
          ) : (
            <EmptyState
              icon={History}
              title={translate('history.emptyTitle')}
              description={translate('history.emptyDescription')}
              action={
                <NavLink
                  href='/matches'
                  pendingLabel={translate('history.loadingMatches')}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  {translate('history.viewMatches')}
                </NavLink>
              }
            />
          )
        ) : (
          <>
            <HistoryList items={items} />
            <PaginationControls
              page={filters.page}
              pageCount={pageCount}
              onChange={(nextPage) => {
                filters.goToPage(nextPage)
                requestScrollToActivity()
              }}
            />
          </>
        )}
      </section>
    </div>
  )
}
