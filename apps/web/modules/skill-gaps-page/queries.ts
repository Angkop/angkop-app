import { gql } from '@apollo/client'

export const SKILL_GAPS_QUERY = gql`
  query SkillGaps($page: Int, $pageSize: Int, $sortBy: SkillGapSort, $jobId: ID) {
    skillGaps(page: $page, pageSize: $pageSize, sortBy: $sortBy, jobId: $jobId) {
      items {
        skill
        confidence
        closestUserSkill
        jobs {
          id
          title
          company
        }
        courses {
          title
          provider
          url
          thumbnail
          description
        }
      }
      total
      courseCount
      jobs {
        id
        title
        company
        gapCount
      }
    }
    savedJobCount
  }
`

// Kept apart from SKILL_GAPS_QUERY so the report never waits on the journey's milestones.
export const SKILL_GAPS_PROGRESS_QUERY = gql`
  query SkillGapsProgress {
    journey {
      skillGapsFlagged
      skillGapsClosed
    }
  }
`

// Only what was already generated. Reading these never calls Gemini.
export const SKILL_GAP_EXPLANATIONS_QUERY = gql`
  query SkillGapExplanations($skills: [String!]!) {
    skillGapExplanations(skills: $skills) {
      skill
      whyItMatters
      headStart
      firstStep
    }
  }
`

// The one call that can reach Gemini, made only when the user presses "Explain This Skill".
export const EXPLAIN_SKILL_GAP_MUTATION = gql`
  mutation ExplainSkillGap($skill: String!) {
    explainSkillGap(skill: $skill) {
      skill
      whyItMatters
      headStart
      firstStep
    }
  }
`

export const SKILL_GAPS_LOADING_STEPS = [
  'Loading your saved jobs',
  'Comparing against your skills',
  'Finding matching courses',
  'Finalizing your report'
]
