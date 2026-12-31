'use client'

import { useCallback } from 'react'
import { gql } from '@apollo/client'
import { useApolloClient } from '@apollo/client/react'
import moment from 'moment-timezone'
import { toast } from 'sonner'
import type { AiUsage } from '@angkop/shared'
import { MANILA_TIMEZONE } from '@/constants/date'

const AI_USAGE_QUERY = gql`
  query AiUsage {
    aiUsage {
      limit
      remaining
      resetsAt
    }
  }
`

type AiUsageQueryResult = { aiUsage: AiUsage | null }

// Returns a function that tells the user how many AI uses they have left today. Call it after an AI
// request succeeds. Accounts without a daily limit see nothing.
export function useAiUsageToast() {
  const apolloClient = useApolloClient()

  return useCallback(async () => {
    const usage = await apolloClient
      .query<AiUsageQueryResult>({ query: AI_USAGE_QUERY, fetchPolicy: 'network-only' })
      .then((result) => result.data?.aiUsage ?? null)
      // The AI request itself worked, so a missing count is not worth an error.
      .catch(() => null)
    if (!usage) return

    if (usage.remaining === 0) {
      const resetTime = moment.tz(usage.resetsAt, MANILA_TIMEZONE).format('MMM D, h:mm A')
      toast.info('You have no AI uses left today', {
        description: `AI features are available again on ${resetTime} Philippine time.`
      })
      return
    }
    toast.info(`You have ${usage.remaining} AI ${usage.remaining === 1 ? 'use' : 'uses'} left today`, {
      description: `Each account gets ${usage.limit} per day, shared by all AI features.`
    })
  }, [apolloClient])
}
