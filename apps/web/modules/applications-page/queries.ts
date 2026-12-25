import { gql } from '@apollo/client'

// Everything a card, a list row and the sheet show about one saved job. The sheet reads this
// fragment from the cache, so an edit made anywhere shows in it at once.
export const SAVED_JOB_FIELDS = gql`
  fragment SavedJobFields on SavedJob {
    id
    status
    tags
    interviewDate
    createdAt
    updatedAt
    hybridScore
    job {
      id
      title
      company
      requiredSkills
      url
      sourceName
    }
  }
`

export const SAVED_JOBS_QUERY = gql`
  ${SAVED_JOB_FIELDS}
  query SavedJobs(
    $page: Int
    $pageSize: Int
    $status: ApplicationStatus
    $statuses: [ApplicationStatus!]
    $search: String
    $sortBy: SavedJobSortField
    $sortDirection: SortDirection
  ) {
    savedJobs(
      page: $page
      pageSize: $pageSize
      status: $status
      statuses: $statuses
      search: $search
      sortBy: $sortBy
      sortDirection: $sortDirection
    ) {
      items {
        ...SavedJobFields
      }
      total
    }
  }
`

// The sheet's own copy, so it opens for any application, loaded on the board or not.
export const SAVED_JOB_QUERY = gql`
  ${SAVED_JOB_FIELDS}
  query SavedJob($jobId: ID!) {
    savedJob(jobId: $jobId) {
      ...SavedJobFields
    }
  }
`

export const SAVED_JOB_STATS_QUERY = gql`
  query SavedJobStats {
    savedJobStats {
      total
      inProgress
      upcomingInterviews
      successful
      statusCounts {
        status
        count
      }
    }
  }
`

// No hybridScore here: the server leaves it out of this query, and selecting it would overwrite the
// real score in the cache with zero.
export const SAVED_JOBS_UP_NEXT_QUERY = gql`
  query SavedJobsUpNext($limit: Int) {
    savedJobsUpNext(limit: $limit) {
      upcomingInterviews {
        id
        status
        interviewDate
        updatedAt
        job {
          id
          title
          company
        }
      }
      needsAttention {
        id
        status
        interviewDate
        updatedAt
        job {
          id
          title
          company
        }
      }
    }
  }
`

// Each mutation selects the fields it changed: Apollo merges them into every query showing the row.
export const UPDATE_STATUS_MUTATION = gql`
  mutation UpdateSavedJobStatus($jobId: ID!, $status: ApplicationStatus!) {
    updateSavedJobStatus(jobId: $jobId, status: $status) {
      id
      status
      updatedAt
    }
  }
`

export const SET_INTERVIEW_DATE_MUTATION = gql`
  mutation SetSavedJobInterviewDate($jobId: ID!, $interviewDate: String) {
    setSavedJobInterviewDate(jobId: $jobId, interviewDate: $interviewDate) {
      id
      interviewDate
      updatedAt
    }
  }
`

export const ADD_TAG_MUTATION = gql`
  mutation AddSavedJobTag($jobId: ID!, $tag: String!) {
    addSavedJobTag(jobId: $jobId, tag: $tag) {
      id
      tags
      updatedAt
    }
  }
`

export const REMOVE_TAG_MUTATION = gql`
  mutation RemoveSavedJobTag($jobId: ID!, $tag: String!) {
    removeSavedJobTag(jobId: $jobId, tag: $tag) {
      id
      tags
      updatedAt
    }
  }
`

export const UNSAVE_JOB_MUTATION = gql`
  mutation UnsaveJob($jobId: ID!) {
    unsaveJob(jobId: $jobId)
  }
`

const APPLICATION_DRAFT_FIELDS = gql`
  fragment ApplicationDraftFields on ApplicationDraft {
    jobId
    subject
    emailBody
    coverLetter
    recipient
    suggestedRecipient
    status
    sentAt
    updatedAt
  }
`

export const APPLICATION_DRAFT_QUERY = gql`
  ${APPLICATION_DRAFT_FIELDS}
  query ApplicationDraft($jobId: ID!) {
    applicationDraft(jobId: $jobId) {
      ...ApplicationDraftFields
    }
  }
`

export const GENERATE_APPLICATION_DRAFT_MUTATION = gql`
  ${APPLICATION_DRAFT_FIELDS}
  mutation GenerateApplicationDraft($jobId: ID!) {
    generateApplicationDraft(jobId: $jobId) {
      ...ApplicationDraftFields
    }
  }
`

export const SAVE_APPLICATION_DRAFT_MUTATION = gql`
  ${APPLICATION_DRAFT_FIELDS}
  mutation SaveApplicationDraft($jobId: ID!, $input: ApplicationDraftInput!) {
    saveApplicationDraft(jobId: $jobId, input: $input) {
      ...ApplicationDraftFields
    }
  }
`

export const SEND_APPLICATION_DRAFT_MUTATION = gql`
  ${APPLICATION_DRAFT_FIELDS}
  mutation SendApplicationDraft($jobId: ID!, $input: ApplicationDraftInput!, $gmailAccessToken: String!) {
    sendApplicationDraft(jobId: $jobId, input: $input, gmailAccessToken: $gmailAccessToken) {
      draft {
        ...ApplicationDraftFields
      }
      savedJob {
        id
        status
        updatedAt
      }
    }
  }
`

// The signed-in user's email: Google's account picker is pointed at it when asking for gmail.send.
export const GMAIL_SENDER_QUERY = gql`
  query GmailSender {
    me {
      id
      email
    }
  }
`
