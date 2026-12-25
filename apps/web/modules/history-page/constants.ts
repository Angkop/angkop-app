import type { InteractionEventType, JourneyMilestoneKind } from '@angkop/shared'
import { Bookmark, Eye, Send, Target, UserCheck, UserPlus, XCircle, type LucideIcon } from 'lucide-react'

export const PAGE_SIZE = 20
export const LOADING_DAYS = 2
export const LOADING_ROWS = 3

export const EVENT_TYPE_ICONS: Record<InteractionEventType, LucideIcon> = {
  view: Eye,
  save: Bookmark,
  apply: Send,
  dismiss: XCircle
}

export const MILESTONE_COPY: Record<JourneyMilestoneKind, { title: string; description: string; icon: LucideIcon }> = {
  JOINED: { title: 'Joined Angkop', description: 'Your first sign-in.', icon: UserPlus },
  PROFILE_COMPLETED: {
    title: 'Set up your profile',
    description: 'Your skills started shaping your matches.',
    icon: UserCheck
  },
  FIRST_VIEW: { title: 'Viewed your first job', description: 'You opened a listing to read it.', icon: Eye },
  FIRST_SAVE: { title: 'Saved your first job', description: 'It started your application tracker.', icon: Bookmark },
  FIRST_APPLY: { title: 'Sent your first application', description: 'Recorded by the browser extension.', icon: Send },
  FIRST_DISMISS: {
    title: 'Dismissed your first job',
    description: 'Dismissals teach your matches what to skip.',
    icon: XCircle
  },
  FIRST_SKILL_GAP: {
    title: 'Got your first skill gap report',
    description: 'Skills to add for the jobs you saved.',
    icon: Target
  }
}
