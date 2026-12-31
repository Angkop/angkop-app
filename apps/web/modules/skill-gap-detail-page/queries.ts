import { gql } from '@apollo/client'

export const SKILL_GAP_QUERY = gql`
  query SkillGapDetail($skill: String!) {
    skillGap(skill: $skill) {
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
    savedJobCount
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
