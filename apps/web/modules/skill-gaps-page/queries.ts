import { gql } from '@apollo/client'
import type { Messages } from 'next-intl'

export const SKILL_GAPS_QUERY = gql`
  query SkillGaps($page: Int, $pageSize: Int) {
    skillGaps(page: $page, pageSize: $pageSize) {
      items {
        skill
        confidence
        courses {
          title
          provider
          url
          thumbnail
          description
        }
      }
      total
    }
    savedJobCount
  }
`

export const SKILL_GAPS_LOADING_STEP_KEYS = [
  'loadingSavedJobs',
  'comparingSkills',
  'findingCourses',
  'finalizing'
] satisfies (keyof Messages['skillGaps']['loadingSteps'])[]
