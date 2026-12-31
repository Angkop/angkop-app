'use client'

import { useMutation, useQuery } from '@apollo/client/react'
import { toast } from 'sonner'
import { useAiUsageToast } from '@/hooks/use-ai-usage-toast'
import {
  EXPLAIN_JOB_MATCH_MUTATION,
  JOB_MATCH_EXPLANATION_QUERY,
  type ExplainJobMatchMutationResult,
  type JobMatchExplanationQueryResult
} from '@/lib/job-match-insight'

export function useMatchExplanation(jobId: string, { skip = false }: { skip?: boolean } = {}) {
  const showAiUsage = useAiUsageToast()
  const stored = useQuery<JobMatchExplanationQueryResult>(JOB_MATCH_EXPLANATION_QUERY, {
    variables: { jobId },
    skip
  })
  const [explainJobMatch, { loading: isGenerating }] = useMutation<ExplainJobMatchMutationResult>(
    EXPLAIN_JOB_MATCH_MUTATION,
    {
      update: (cache, { data }) => {
        if (!data) return
        cache.writeQuery<JobMatchExplanationQueryResult>({
          query: JOB_MATCH_EXPLANATION_QUERY,
          variables: { jobId },
          data: { jobMatchExplanation: data.explainJobMatch }
        })
      }
    }
  )

  async function generate() {
    try {
      await explainJobMatch({ variables: { jobId } })
      void showAiUsage()
    } catch (caught) {
      toast.error('Could not explain this match', {
        description: caught instanceof Error ? caught.message : undefined
      })
    }
  }

  return {
    explanation: stored.data?.jobMatchExplanation ?? null,
    isLoading: stored.loading && !stored.data,
    loadError: stored.data ? undefined : stored.error,
    reload: stored.refetch,
    isGenerating,
    generate
  }
}
