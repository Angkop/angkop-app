import { gql } from '@apollo/client'
import type { JobMatchBreakdown, MatchExplanation } from '@angkop/shared'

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

// The AI-written text. The query only reads a stored one; the mutation is what generates it.
export const JOB_MATCH_EXPLANATION_QUERY = gql`
  query JobMatchExplanation($jobId: ID!) {
    jobMatchExplanation(jobId: $jobId) {
      hybridScore
      skillsReason
      activityReason
      explanation
    }
  }
`

export type JobMatchExplanationQueryResult = { jobMatchExplanation: MatchExplanation | null }

export const EXPLAIN_JOB_MATCH_MUTATION = gql`
  mutation ExplainJobMatch($jobId: ID!) {
    explainJobMatch(jobId: $jobId) {
      hybridScore
      skillsReason
      activityReason
      explanation
    }
  }
`

export type ExplainJobMatchMutationResult = { explainJobMatch: MatchExplanation }

export const MATCH_EXPLANATION_LOADING_STEPS = ['Reading your match results', 'Writing your explanation']
