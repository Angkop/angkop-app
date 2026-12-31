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

export const SKILL_GAPS_LOADING_STEPS = [
  'Loading your saved jobs',
  'Comparing against your skills',
  'Finding matching courses',
  'Finalizing your report'
]
