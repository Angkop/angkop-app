import { useState } from 'react'
import { useApolloClient, useMutation } from '@apollo/client/react'
import { toast } from 'sonner'
import { SAVED_JOB_DERIVED_FIELDS } from '@/constants/job-cache'
import { getStoredToken } from '@/lib/auth'
import { invalidateCachedFields } from '@/lib/job-cache'
import { SAVE_JOB_MUTATION } from '@/lib/job-matches'

// Saving a listing from the public /listings pages, where the viewer may not be signed in.
// `initiallySaved` usually arrives from an async query after mount, so the saved state is derived
// from it rather than snapshotted into useState.
export function useSaveListing(listingId: string, initiallySaved: boolean) {
  const [justSaved, setJustSaved] = useState(false)
  const apolloClient = useApolloClient()
  const [saveJob, { loading: isSaving }] = useMutation(SAVE_JOB_MUTATION)

  async function save() {
    if (!getStoredToken()) {
      toast.error('Sign in to save jobs')
      return
    }
    try {
      await saveJob({ variables: { jobId: listingId } })
      setJustSaved(true)
      // Saved ids, the saved lists, the skill gap report and the matches feed all depend on this.
      invalidateCachedFields(apolloClient, SAVED_JOB_DERIVED_FIELDS)
      toast.success('Saved to your applications')
    } catch (error) {
      toast.error('Could not save this job', {
        description: error instanceof Error ? error.message : undefined
      })
    }
  }

  return { isSaved: initiallySaved || justSaved, isSaving, save }
}
