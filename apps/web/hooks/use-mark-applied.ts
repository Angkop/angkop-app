import { useApolloClient, useMutation } from '@apollo/client/react'
import { toast } from 'sonner'
import { SAVED_JOB_DERIVED_FIELDS } from '@/constants/job-cache'
import { invalidateCachedFields } from '@/lib/job-cache'
import { LOG_INTERACTION_MUTATION } from '@/lib/job-matches'

// Records that the user applied. The server also adds the job to their applications as Applied.
export function useMarkApplied(jobId: string) {
  const apolloClient = useApolloClient()
  const [logInteraction] = useMutation(LOG_INTERACTION_MUTATION)

  return async function markApplied() {
    try {
      await logInteraction({ variables: { jobId, eventType: 'apply' }, refetchQueries: ['SavedJobIds'] })
      invalidateCachedFields(apolloClient, SAVED_JOB_DERIVED_FIELDS)
      toast.success('Added to your applications as Applied')
    } catch (error) {
      toast.error('Could not record your application', {
        description: error instanceof Error ? error.message : undefined
      })
    }
  }
}
