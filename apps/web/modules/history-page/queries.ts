import { gql } from '@apollo/client'

export const INTERACTION_HISTORY_QUERY = gql`
  query InteractionHistory($page: Int, $pageSize: Int, $eventType: String) {
    interactionHistory(page: $page, pageSize: $pageSize, eventType: $eventType) {
      items {
        id
        eventType
        createdAt
        job {
          id
          title
          company
        }
      }
      total
    }
  }
`

// Application progress comes from savedJobStats, the same figures the Applications page shows.
export const JOURNEY_QUERY = gql`
  query Journey {
    journey {
      milestones {
        kind
        date
      }
      eventCounts {
        eventType
        count
      }
      skillGapsFlagged
      skillGapsClosed
    }
    savedJobStats {
      total
      inProgress
      successful
    }
  }
`
