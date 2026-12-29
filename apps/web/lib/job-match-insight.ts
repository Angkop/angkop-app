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
      preferenceWeight
      preferenceFit {
        score
        factors {
          factor
          score
        }
      }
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

// Shown in place of a score that could not be worked out. Neither counts toward the match.
export const NO_ACTIVITY_SCORE_REASON =
  "There isn't enough activity from similar job seekers yet, so this doesn't change your score."
export const NO_PREFERENCE_FIT_REASON =
  'Nothing to compare yet. Add a location, work setup, job type or salary to your profile. Some postings leave these out.'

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
