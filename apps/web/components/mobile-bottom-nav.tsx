'use client'

import { useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Menu, X } from 'lucide-react'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { MOBILE_MENU_LINKS, MOBILE_TAB_LINKS } from '@/constants/nav'
import { useIsTextFieldFocused } from '@/hooks/use-is-text-field-focused'
import { useTabBarDrag } from '@/hooks/use-tab-bar-drag'
import { cn, isActivePath } from '@/lib/utils'

const MENU_INDEX = MOBILE_TAB_LINKS.length
const TAB_COUNT = MOBILE_TAB_LINKS.length + 1
// Matches the bar's p-1, which the highlight's position is measured from.
const BAR_PADDING_PX = 4

const TAB_CLASS_NAME =
  'relative z-10 flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-full text-2xs leading-none transition-colors duration-200 outline-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring'

function getActiveIndex(pathname: string) {
  if (MOBILE_MENU_LINKS.some((link) => isActivePath(pathname, link.href))) return MENU_INDEX
  return MOBILE_TAB_LINKS.findIndex((link) => isActivePath(pathname, link.href))
}

// The phone and tablet navigation, modeled on Oboda's: a floating pill whose highlight springs to
// the selected tab and follows a finger dragged along it. Pages that don't fit are in the last
// tab's popover.
export function MobileBottomNav() {
  const router = useRouter()
  const pathname = usePathname()
  const isTyping = useIsTextFieldFocused()
  const barRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  // Moves the highlight as soon as a tab is picked, without waiting for the page to load.
  const [pending, setPending] = useState<{ index: number; pathname: string } | null>(null)
  if (pending && pending.pathname !== pathname) setPending(null)

  function handleSelect(index: number) {
    const link = MOBILE_TAB_LINKS[index]
    if (!link) {
      setIsMenuOpen((prev) => !prev)
      return
    }
    setIsMenuOpen(false)
    if (pathname === link.href) {
      setPending(null)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setPending({ index, pathname })
    router.push(link.href)
  }

  const { drag, handlers } = useTabBarDrag(TAB_COUNT, BAR_PADDING_PX, handleSelect)

  const restIndex = isMenuOpen ? MENU_INDEX : (pending?.index ?? getActiveIndex(pathname))
  const highlightedIndex = drag ? drag.index : restIndex
  const highlightStyle = {
    '--tab-count': TAB_COUNT,
    '--tab-x': drag ? `${drag.x}px` : `${Math.max(restIndex, 0) * 100}%`
  } as CSSProperties

  // Pointer presses are handled on the bar (so a drag can end on any tab). A click with no
  // pointer behind it comes from the keyboard or a screen reader, and is left to the element.
  function handleTabClick(event: MouseEvent) {
    if (event.detail !== 0) event.preventDefault()
  }

  return (
    <div
      className={cn(
        'pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform duration-300 ease-out motion-reduce:transition-none lg:hidden',
        isTyping && 'translate-y-[calc(100%+1rem)]'
      )}
    >
      <Popover open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <PopoverAnchor asChild>
          <nav
            ref={barRef}
            aria-label="Main navigation"
            {...handlers}
            className={cn(
              'pointer-events-auto relative mx-auto flex h-15 max-w-105 touch-none rounded-full border border-border bg-background/75 p-1 shadow-lg backdrop-blur-lg backdrop-saturate-150 transition-transform select-none motion-reduce:transition-none',
              drag
                ? 'scale-[1.03] delay-150 duration-400 ease-[cubic-bezier(.3,1.4,.5,1)]'
                : 'duration-250 ease-[cubic-bezier(.2,.8,.3,1)]'
            )}
          >
            <span
              aria-hidden
              style={highlightStyle}
              className={cn(
                'pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/var(--tab-count))] translate-x-(--tab-x) rounded-full bg-primary/10 motion-reduce:transition-none',
                drag ? 'scale-x-110 scale-y-115' : 'scale-100',
                drag?.isMoving
                  ? 'transition-[scale] duration-300 ease-[cubic-bezier(.3,1.4,.5,1)]'
                  : drag
                    ? 'transition-[translate,scale] duration-200 ease-[cubic-bezier(.22,1,.36,1)]'
                    : 'transition-[translate,scale,opacity] duration-500 ease-[cubic-bezier(.25,1.6,.45,1)]',
                highlightedIndex < 0 && 'opacity-0'
              )}
            />
            {MOBILE_TAB_LINKS.map((link, index) => {
              const Icon = link.icon
              const isHighlighted = highlightedIndex === index
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  draggable={false}
                  onClick={handleTabClick}
                  aria-current={isActivePath(pathname, link.href) ? 'page' : undefined}
                  className={cn(
                    TAB_CLASS_NAME,
                    isHighlighted ? 'font-semibold text-primary' : 'font-medium text-muted-foreground'
                  )}
                >
                  <Icon className="size-5" strokeWidth={isHighlighted ? 2.2 : 1.8} aria-hidden />
                  {link.label}
                </Link>
              )
            })}
            <button
              ref={menuButtonRef}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={isMenuOpen}
              onClick={(event) => {
                if (event.detail === 0) handleSelect(MENU_INDEX)
              }}
              className={cn(
                TAB_CLASS_NAME,
                highlightedIndex === MENU_INDEX
                  ? 'font-semibold text-primary'
                  : 'font-medium text-muted-foreground'
              )}
            >
              <span className="relative size-5" aria-hidden>
                <Menu
                  className={cn(
                    'absolute inset-0 size-5 transition duration-300 motion-reduce:transition-none',
                    isMenuOpen && 'scale-50 rotate-90 opacity-0'
                  )}
                />
                <X
                  className={cn(
                    'absolute inset-0 size-5 transition duration-300 motion-reduce:transition-none',
                    !isMenuOpen && 'scale-50 -rotate-90 opacity-0'
                  )}
                />
              </span>
              Menu
            </button>
          </nav>
        </PopoverAnchor>
        <PopoverContent
          side="top"
          align="end"
          sideOffset={12}
          aria-label="More pages"
          // The bar decides for itself what a press on it does to the menu. Closing here as well
          // would make the Menu tab close the popover and then open it again.
          onInteractOutside={(event) => {
            if (event.target instanceof Node && barRef.current?.contains(event.target)) event.preventDefault()
          }}
          // Focus goes back to the Menu tab only for keyboard users. After a touch it would leave a
          // focus ring on the tab, or take focus from the field that was just pressed.
          onEscapeKeyDown={() => menuButtonRef.current?.focus({ preventScroll: true })}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className="angkop-nav-popover w-56 origin-(--radix-popover-content-transform-origin) rounded-2xl lg:hidden"
        >
          <ul className="flex flex-col gap-0.5">
            {MOBILE_MENU_LINKS.map((link) => {
              const Icon = link.icon
              const isActive = isActivePath(pathname, link.href)
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => {
                      setIsMenuOpen(false)
                      if (pathname !== link.href) setPending({ index: MENU_INDEX, pathname })
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted active:bg-muted'
                    )}
                  >
                    <Icon className="size-4.5" strokeWidth={1.75} aria-hidden />
                    {link.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  )
}
