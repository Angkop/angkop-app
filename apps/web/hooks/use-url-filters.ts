import { useCallback, useEffect, useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { SEARCH_DEBOUNCE_MS } from '@/constants/filters'
import { withSearchParams } from '@/lib/utils'

type ParamPatch = Record<string, string | number | undefined>

// Every filtered list keeps its filters, search and page in the URL, so they survive a refresh,
// follow back/forward and can be shared as a link. A filter applies as soon as it is picked; the
// search box applies after a pause in typing. Changing a filter or the search goes back to page 1.
export function useUrlFilters({ searchKey = 'q' }: { searchKey?: string } = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // On a server-rendered page the new results arrive with the navigation; the pending flag is
  // what lets the list show a loading state meanwhile.
  const [isPending, startTransition] = useTransition()

  const page = Math.max(1, Math.floor(Number(searchParams.get('page'))) || 1)
  const appliedSearch = searchParams.get(searchKey) ?? ''

  const [draftSearch, setDraftSearch] = useState(appliedSearch)
  // The search this hook itself last put in the URL. The URL can catch up after more letters were
  // typed; without this, that late change would overwrite them with the older text.
  const [pushedSearch, setPushedSearch] = useState(appliedSearch)
  const [seenAppliedSearch, setSeenAppliedSearch] = useState(appliedSearch)

  // The URL's search changed. If this hook pushed it, the draft already has it (or newer);
  // otherwise it came from outside (back/forward, a shared link, Clear Filters) and the draft
  // follows. Adjusted during render so it runs only when the URL value changes.
  if (appliedSearch !== seenAppliedSearch) {
    setSeenAppliedSearch(appliedSearch)
    if (appliedSearch !== pushedSearch) {
      setDraftSearch(appliedSearch)
      setPushedSearch(appliedSearch)
    }
  }

  const updateParams = useCallback(
    (patch: ParamPatch) => {
      const next = withSearchParams(searchParams, patch)
      startTransition(() => {
        router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false })
      })
    },
    [router, pathname, searchParams]
  )

  useEffect(() => {
    if (draftSearch === pushedSearch) return
    const timer = setTimeout(() => {
      setPushedSearch(draftSearch)
      updateParams({ [searchKey]: draftSearch || undefined, page: undefined })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [draftSearch, pushedSearch, searchKey, updateParams])

  const getParam = useCallback((key: string) => searchParams.get(key), [searchParams])

  function setFilter(key: string, value: string | undefined) {
    updateParams({ [key]: value, page: undefined })
  }

  // Clears the search and every named filter in one navigation.
  function clearFilters(keys: string[]) {
    const patch: ParamPatch = { [searchKey]: undefined, page: undefined }
    for (const key of keys) patch[key] = undefined
    setDraftSearch('')
    setPushedSearch('')
    updateParams(patch)
  }

  const goToPage = useCallback(
    (nextPage: number) => updateParams({ page: nextPage === 1 ? undefined : nextPage }),
    [updateParams]
  )

  return {
    page,
    appliedSearch,
    draftSearch,
    setDraftSearch,
    getParam,
    setFilter,
    clearFilters,
    goToPage,
    isPending
  }
}
