import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Every heading and number style in the app, defined once. Body copy and captions use the scale's
// own steps (`text-sm`, `text-xs`, `text-2xs`) or <Text>; nothing uses an arbitrary pixel size.
export const HEADING_CLASS_NAMES = {
  // The one big title on a detail page (a match or a listing).
  hero: 'font-display text-3xl font-semibold tracking-tight text-balance break-words sm:text-5xl',
  // The page title, once per page (PageHeader uses it).
  page: 'font-display text-2xl font-medium tracking-tight text-balance break-words',
  // A card, sheet or step title.
  title: 'font-display text-xl font-semibold tracking-tight break-words',
  // A section inside a page.
  section: 'text-sm font-semibold',
  // A group inside a section.
  subsection: 'text-sm font-medium'
} as const

export const TEXT_CLASS_NAMES = {
  body: 'text-sm',
  muted: 'text-sm text-muted-foreground',
  caption: 'text-xs text-muted-foreground',
  // The smallest text: a unit under a number, a step counter.
  micro: 'text-2xs text-muted-foreground'
} as const

export const NUMERAL_CLASS_NAMES = {
  sm: 'font-display text-sm font-medium tabular-nums',
  lg: 'font-display text-2xl font-medium tracking-tight tabular-nums'
} as const

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4'

// `as` is the document outline and `variant` is the look, so a card title can stay an h3 while
// looking like a title. Color defaults to foreground; pass a text color in className to change it.
export function Heading({
  as: Tag = 'h2',
  variant = 'section',
  id,
  className,
  children
}: {
  as?: HeadingTag
  variant?: keyof typeof HEADING_CLASS_NAMES
  id?: string
  className?: string
  children: ReactNode
}) {
  return (
    <Tag id={id} className={cn('text-foreground', HEADING_CLASS_NAMES[variant], className)}>
      {children}
    </Tag>
  )
}

export function Text({
  as: Tag = 'p',
  variant = 'body',
  className,
  children
}: {
  as?: 'p' | 'span' | 'div'
  variant?: keyof typeof TEXT_CLASS_NAMES
  className?: string
  children: ReactNode
}) {
  return <Tag className={cn(TEXT_CLASS_NAMES[variant], className)}>{children}</Tag>
}

// Counts, stats and percentages: the display face with even-width digits.
export function Numeral({
  size = 'sm',
  className,
  children
}: {
  size?: keyof typeof NUMERAL_CLASS_NAMES
  className?: string
  children: ReactNode
}) {
  return <span className={cn(NUMERAL_CLASS_NAMES[size], className)}>{children}</span>
}
