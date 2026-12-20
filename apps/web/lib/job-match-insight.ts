import { gql } from '@apollo/client'
import type { MatchInsight } from '@angkop/shared'
import type { Messages } from 'next-intl'

export const JOB_MATCH_INSIGHT_QUERY = gql`
  query JobMatchInsight($jobId: ID!) {
    jobMatchInsight(jobId: $jobId) {
      semanticScore
      collaborativeScore
      hybridScore
      requiredSkillsCount
      interactionCount
      collaborativeWeight
      skillsReason
      activityReason
      matchingSkills
      missingSkills
      explanation
    }
  }
`

export type JobMatchInsightQueryResult = { jobMatchInsight: MatchInsight }

export const MATCH_INSIGHT_LOADING_STEP_KEYS = [
  'loadingJob',
  'comparingSkills',
  'checkingActivity',
  'writingExplanation'
] satisfies (keyof Messages['matches']['insight']['loadingSteps'])[]
