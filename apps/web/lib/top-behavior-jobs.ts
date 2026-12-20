import { gql } from '@apollo/client'
import type { TopBehaviorJobs } from '@angkop/shared'

export const TOP_BEHAVIOR_JOBS_QUERY = gql`
  query TopBehaviorJobs {
    topBehaviorJobs {
      hasInteractions
      items {
        hybridScore
        reason
        job {
          id
          title
          company
          sourceName
        }
      }
    }
  }
`

export type TopBehaviorJobsQueryResult = { topBehaviorJobs: TopBehaviorJobs }
