import { Briefcase, ClipboardList, Globe, History, LayoutDashboard, ListChecks, Target } from 'lucide-react'

// Pages that need more than the default reading width (the dashboard's fit map is a chart, and
// the matches grid, each match's page and the skill gap report lay out in columns).
export const WIDE_PAGE_PATHS = [
  '/dashboard',
  '/matches',
  '/skill-gaps',
  '/applications',
  '/history',
  '/resume',
  '/job-sites'
]

// Profile isn't a nav link — it opens as a side sheet from the Account button in AppShell's
// header (see modules/profile-page/profile-sheet.tsx), not from the top-level nav.
export const NAV_LINKS = [
  { href: '/dashboard', label: 'Home', icon: LayoutDashboard, solidIcon: false },
  { href: '/matches', label: 'Matches', icon: ListChecks, solidIcon: false },
  { href: '/listings', label: 'Jobs', icon: Briefcase, solidIcon: false },
  { href: '/job-sites', label: 'Job Sites', icon: Globe, solidIcon: false },
  { href: '/skill-gaps', label: 'Skill Gaps', icon: Target, solidIcon: false },
  { href: '/applications', label: 'Applications', icon: ClipboardList, solidIcon: false },
  { href: '/history', label: 'History', icon: History, solidIcon: false }
]

// Below the lg breakpoint the bottom bar has room for these four, plus a Menu tab whose popover
// lists the rest (see components/mobile-bottom-nav.tsx).
const MOBILE_TAB_PATHS = ['/dashboard', '/matches', '/listings', '/applications']

// "Applications" is wider than a tab on a phone, so the bar uses a shorter label.
export const MOBILE_TAB_LINKS = NAV_LINKS.filter((link) => MOBILE_TAB_PATHS.includes(link.href)).map((link) =>
  link.href === '/applications' ? { ...link, label: 'Applied' } : link
)
export const MOBILE_MENU_LINKS = NAV_LINKS.filter((link) => !MOBILE_TAB_PATHS.includes(link.href))
