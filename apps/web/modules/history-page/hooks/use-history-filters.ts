import { useCallback } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { INTERACTION_EVENT_TYPES, type InteractionEventType } from '@angkop/shared'
import { withSearchParams } from '@/lib/utils'

const EVENT_TYPE_SET = new Set<string>(INTERACTION_EVENT_TYPES)

function isEventType(value: string | null): value is InteractionEventType {
  return value !== null && EVENT_TYPE_SET.has(value)
}

// The filter and page live in the URL, so they survive a refresh and follow back/forward.
export function useHistoryFilters() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const page = Number(searchParams.get('page')) || 1
  const rawType = searchParams.get('type')
  const eventType = isEventType(rawType) ? rawType : null

  const updateParams = useCallback(
    (patch: Record<string, string | number | undefined>) => {
      const next = withSearchParams(searchParams, patch)
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false })
    },
    [router, pathname, searchParams]
  )

  function selectEventType(next: InteractionEventType | null) {
    updateParams({ type: next ?? undefined, page: undefined })
  }

  function goToPage(nextPage: number) {
    updateParams({ page: nextPage === 1 ? undefined : nextPage })
  }

  return { page, eventType, selectEventType, goToPage }
}
