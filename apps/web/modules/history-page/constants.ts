import type { InteractionEventType, JourneyMilestoneKind } from '@angkop/shared'
import { Bookmark, Eye, Send, Target, UserCheck, UserPlus, XCircle, type LucideIcon } from 'lucide-react'

export const PAGE_SIZE = 20
export const LOADING_ROWS = 5

export const EVENT_TYPE_ICONS: Record<InteractionEventType, LucideIcon> = {
  view: Eye,
  save: Bookmark,
  apply: Send,
  dismiss: XCircle
}

export const MILESTONE_ICONS: Record<JourneyMilestoneKind, LucideIcon> = {
  JOINED: UserPlus,
  PROFILE_COMPLETED: UserCheck,
  FIRST_VIEW: Eye,
  FIRST_SAVE: Bookmark,
  FIRST_APPLY: Send,
  FIRST_DISMISS: XCircle,
  FIRST_SKILL_GAP: Target
}
