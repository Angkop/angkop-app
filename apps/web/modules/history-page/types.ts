import type { InteractionHistoryPage, Journey } from '@angkop/shared'

export type InteractionHistoryQueryResult = {
  interactionHistory: InteractionHistoryPage
}

export type JourneyApplicationStats = {
  total: number
  inProgress: number
  successful: number
}

export type JourneyQueryResult = {
  journey: Journey
  savedJobStats: JourneyApplicationStats
}
