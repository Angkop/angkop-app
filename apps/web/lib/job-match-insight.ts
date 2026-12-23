import { gql } from '@apollo/client'
import type { JobMatchBreakdown, MatchInsight } from '@angkop/shared'

// Numbers and skill lists, computed by the server without AI.
export const JOB_MATCH_BREAKDOWN_QUERY = gql`
  query JobMatchBreakdown($jobId: ID!) {
    jobMatchBreakdown(jobId: $jobId) {
      semanticScore
      collaborativeScore
      hybridScore
      requiredSkillsCount
      interactionCount
      collaborativeWeight
      matchingSkills
      missingSkills
    }
  }
`

export type JobMatchBreakdownQueryResult = { jobMatchBreakdown: JobMatchBreakdown }

// The AI-written text only.
export const JOB_MATCH_INSIGHT_QUERY = gql`
  query JobMatchInsight($jobId: ID!) {
    jobMatchInsight(jobId: $jobId) {
      skillsReason
      activityReason
      explanation
    }
  }
`

export type JobMatchInsightQueryResult = {
  jobMatchInsight: Pick<MatchInsight, 'skillsReason' | 'activityReason' | 'explanation'>
}

export const MATCH_INSIGHT_LOADING_STEPS = [
  'Loading job details',
  'Writing your personalized explanation'
]
