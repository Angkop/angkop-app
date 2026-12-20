'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useQuery } from '@apollo/client/react'
import { History, SearchX } from 'lucide-react'
import { INTERACTION_EVENT_LABELS, INTERACTION_EVENT_TYPES } from '@angkop/shared'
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

export function HistoryPage() {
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
      INTERACTION_EVENT_TYPES.map((eventType) => ({ value: eventType, label: INTERACTION_EVENT_LABELS[eventType] })),
    []
  )

  const items = history.data?.interactionHistory.items ?? []
  const total = history.data?.interactionHistory.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div>
      <PageHeader title='History' description='Everything you have done on Angkop, and how far you have come.' />

      <section aria-labelledby='journey-heading' className='mb-10'>
        <h2 id='journey-heading' className='mb-4 text-sm font-semibold text-foreground'>
          Your Journey
        </h2>
        {journey.loading && !journey.data ? (
          <JourneySkeleton />
        ) : journey.error ? (
          <ErrorMessage onRetry={journey.refetch} retryLabel='Reload Journey'>
            Could not load your journey: {journey.error.message}
          </ErrorMessage>
        ) : journey.data ? (
          <JourneyRoadmap journey={journey.data.journey} applications={journey.data.savedJobStats} />
        ) : null}
      </section>

      <section ref={activityRef} aria-labelledby='activity-heading' className='flex scroll-mt-20 flex-col gap-4'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='flex items-center gap-3'>
            <h2 id='activity-heading' className='text-sm font-semibold text-foreground'>
              Activity
            </h2>
            <FilterSelect
              label='Activity type'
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
              {total} event{total === 1 ? '' : 's'}
            </p>
          ) : null}
        </div>

        {history.loading && !history.data ? (
          <HistoryRowsSkeleton />
        ) : history.error ? (
          <ErrorMessage onRetry={history.refetch} retryLabel='Reload History'>
            Could not load your history: {history.error.message}
          </ErrorMessage>
        ) : items.length === 0 ? (
          filters.eventType ? (
            <EmptyState
              icon={SearchX}
              title={`No ${INTERACTION_EVENT_LABELS[filters.eventType].toLowerCase()} jobs yet`}
              description='Pick another activity type, or clear the filter to see everything.'
            />
          ) : (
            <EmptyState
              icon={History}
              title='No activity yet'
              description='Your history fills in as you view, save and dismiss jobs. Start with the jobs that match your profile.'
              action={
                <NavLink
                  href='/matches'
                  pendingLabel='Loading matches…'
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  View Matches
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
