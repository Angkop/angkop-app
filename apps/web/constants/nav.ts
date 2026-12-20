import {
  Briefcase,
  ClipboardList,
  History,
  LayoutDashboard,
  ListChecks,
  Target,
  type LucideIcon
} from 'lucide-react'
import type { Messages } from 'next-intl'

// Pages that need more than the default reading width (the dashboard's fit map is a chart, and
// the matches grid and each match's page lay out in columns).
export const WIDE_PAGE_PATHS = ['/dashboard', '/matches', '/applications', '/history']

// Profile isn't a nav link — it opens as a side sheet from the Account button in AppShell's
// header (see modules/profile-page/profile-sheet.tsx), not from the top-level nav.
type NavLink = {
  href: string
  labelKey: keyof Messages['nav']['links']
  icon: LucideIcon
  solidIcon: boolean
}

export const NAV_LINKS: NavLink[] = [
  { href: '/dashboard', labelKey: 'jobFeed', icon: LayoutDashboard, solidIcon: false },
  { href: '/matches', labelKey: 'matches', icon: ListChecks, solidIcon: false },
  { href: '/listings', labelKey: 'jobs', icon: Briefcase, solidIcon: false },
  { href: '/skill-gaps', labelKey: 'skillGaps', icon: Target, solidIcon: false },
  { href: '/applications', labelKey: 'applications', icon: ClipboardList, solidIcon: false },
  { href: '/history', labelKey: 'history', icon: History, solidIcon: false }
]
