'use client'

import { useQuery } from '@apollo/client/react'
import { Bookmark, Check } from 'lucide-react'
import { NavLink } from '@/components/nav-link'
import { Button, buttonVariants } from '@/components/ui/button'
import { useIsSignedIn } from '@/hooks/use-is-signed-in'
import { useSaveListing } from '@/hooks/use-save-listing'
import { SAVED_JOB_IDS_QUERY, type SavedJobIdsQueryResult } from '@/lib/job-matches'
import { ApplyLink } from './apply-link'

// The sidebar's actions on the public listing page: apply (the one primary) and save.
export function ListingActions({
  jobId,
  sourceUrl,
  sourceName
}: {
  jobId: string
  sourceUrl: string
  sourceName: string
}) {
  const isSignedIn = useIsSignedIn()
  const { data } = useQuery<SavedJobIdsQueryResult>(SAVED_JOB_IDS_QUERY, { skip: !isSignedIn })
  const { isSaved, isSaving, save } = useSaveListing(jobId, Boolean(data?.savedJobIds.includes(jobId)))

  return (
    <div className="space-y-2">
      <ApplyLink jobId={jobId} sourceUrl={sourceUrl} sourceName={sourceName} className="w-full" />

      {isSaved ? (
        <NavLink
          href="/applications"
          pendingLabel="Loading applications…"
          className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'w-full' })}
        >
          <Check className="size-4" />
          Saved. View Applications
        </NavLink>
      ) : (
        <Button type="button" variant="secondary" size="sm" className="w-full" isLoading={isSaving} onClick={save}>
          <Bookmark className="size-4" />
          Save Job
        </Button>
      )}
    </div>
  )
}
