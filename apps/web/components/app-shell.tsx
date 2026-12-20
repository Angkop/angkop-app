'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { usePathname, useRouter } from 'next/navigation'
import { gql } from '@apollo/client'
import { useQuery } from '@apollo/client/react'
import { Menu, X } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { BrandMark } from '@/components/brand-mark'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { LoadingSkeleton } from '@/components/loading-skeleton'
import { PageLoader } from '@/components/page-loader'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SIGN_OUT_MIN_DURATION_MS } from '@/constants/auth'
import { NAV_LINKS, WIDE_PAGE_PATHS } from '@/constants/nav'
import { clearStoredToken, getStoredToken } from '@/lib/auth'
import { supabaseClient } from '@/lib/supabase-client'
import { cn, getInitials } from '@/lib/utils'
import { LanguageSwitcher } from '@/components/language-switcher'

const loadProfileSheet = () => import('@/modules/profile-page/profile-sheet').then((mod) => mod.ProfileSheet)

// The profile sheet (and everything it pulls in - the editor, its field sections, the resume
// import dialog) only ever renders once the user opens it, so its JS has no reason to ship in
// app-shell's own bundle, which every single page pays for on load.
const ProfileSheet = dynamic(loadProfileSheet, { ssr: false })

// Starts the chunk download before the click lands, so the sheet doesn't open onto a wait.
function preloadProfileSheet() {
  void loadProfileSheet()
}

const ME_QUERY = gql`
  query AppShellMe {
    me {
      email
      name
    }
  }
`

type MeQueryResult = {
  me: { email: string; name: string | null }
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AppShell({
  children,
  requireAuth = true,
  mainClassName
}: {
  children: ReactNode
  // /listings renders through AppShell too (for the navbar) but must stay reachable
  // without a session — the browser extension scrapes it, and it's meant to be a
  // public-facing page (see ARCHITECTURE.md). Pass false there to skip the redirect.
  requireAuth?: boolean
  mainClassName?: string
}) {
  const translate = useTranslations('nav')
  const router = useRouter()
  const pathname = usePathname()
  const [isChecking, setIsChecking] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  // The sheet (and its profile queries) mounts on first open and then stays mounted, so
  // reopening it keeps the editor state and the close animation can play.
  const [hasOpenedProfile, setHasOpenedProfile] = useState(false)
  // Starts false to match the server-rendered pass (localStorage doesn't exist there) —
  // only ever updated from the effect below, never read during render, so the client's
  // first render still matches the server's and React doesn't flag a hydration mismatch.
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const { data } = useQuery<MeQueryResult>(ME_QUERY, { skip: isChecking || !isAuthenticated })

  useEffect(() => {
    const authed = Boolean(getStoredToken())
    setIsAuthenticated(authed)
    if (requireAuth && !authed) {
      router.replace('/')
      return
    }
    setIsChecking(false)
  }, [router, requireAuth])

  // Only protected pages (requireAuth) hold their content back while we check — /listings
  // (requireAuth false) renders immediately so the extension's scraper never waits on client
  // JS. The header still renders, so the page shows its chrome and a skeleton, not a blank.
  const isHoldingContent = requireAuth && isChecking
  const defaultMainClassName = WIDE_PAGE_PATHS.some((path) => isActive(pathname, path)) ? 'max-w-5xl' : 'max-w-2xl'

  const email = data?.me.email ?? ''
  const name = data?.me.name ?? null
  const initials = email ? getInitials(name, email) : ''

  function handleOpenProfile() {
    setHasOpenedProfile(true)
    setIsProfileOpen(true)
  }

  async function handleSignOut() {
    setIsSigningOut(true)
    // The profile sheet (where Sign out is) and the mobile menu render above the loader screen, so
    // they would stay open on top of it for the whole wait.
    setIsProfileOpen(false)
    setMobileOpen(false)
    try {
      // Held for a minimum so the brand loader below is actually seen, not flashed.
      await Promise.all([
        supabaseClient.auth.signOut(),
        new Promise((resolve) => setTimeout(resolve, SIGN_OUT_MIN_DURATION_MS))
      ])
      clearStoredToken()
      router.replace('/')
    } catch {
      toast.error(translate('signOutFailed'))
      setIsSigningOut(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {isSigningOut ? (
        <div className="fixed inset-0 z-50">
          <PageLoader label={translate('signingOut')} />
        </div>
      ) : null}
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="flex h-14 w-full items-center gap-2 px-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="flex items-center gap-2">
            <BrandMark />
            <span className="font-display text-sm font-medium tracking-tight text-foreground">
              {translate('appName')}
            </span>
          </Link>

          <nav aria-label={translate('primaryNavigation')} className="ml-6 hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  isActive(pathname, link.href)
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {translate(`links.${link.labelKey}`)}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitcher />
            {isChecking ? (
              <div className="size-9 animate-pulse rounded-full bg-muted" aria-hidden />
            ) : isAuthenticated ? (
              <button
                type="button"
                onClick={handleOpenProfile}
                onPointerEnter={preloadProfileSheet}
                onFocus={preloadProfileSheet}
                aria-label={translate('openAccount')}
                aria-haspopup="dialog"
                className="flex min-h-11 min-w-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md px-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar className="size-7">
                  <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden text-xs leading-none font-normal text-foreground sm:block">
                  {translate('account')}
                </span>
              </button>
            ) : (
              <Link href="/" className="text-sm font-medium whitespace-nowrap text-primary hover:underline">
                {translate('signIn')}
              </Link>
            )}

            {hasOpenedProfile ? (
              <ProfileSheet
                open={isProfileOpen}
                onOpenChange={setIsProfileOpen}
                isSigningOut={isSigningOut}
                onSignOut={handleSignOut}
              />
            ) : null}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  onClick={() => setMobileOpen((prev) => !prev)}
                  aria-label={translate('toggleNavigation')}
                  aria-expanded={mobileOpen}
                  aria-controls="mobile-nav"
                >
                  {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{mobileOpen ? translate('closeMenu') : translate('openMenu')}</TooltipContent>
            </Tooltip>
          </div>
        </div>

        {mobileOpen ? (
          <nav id="mobile-nav" className="flex flex-col gap-0.5 border-t border-border px-4 py-2 lg:hidden">
            {NAV_LINKS.map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex min-h-11 items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium',
                    isActive(pathname, link.href) ? 'bg-primary/10 text-primary' : 'text-muted-foreground'
                  )}
                >
                  <Icon className="size-4" strokeWidth={1.75} fill={link.solidIcon ? 'currentColor' : 'none'} />
                  {translate(`links.${link.labelKey}`)}
                </Link>
              )
            })}
          </nav>
        ) : null}
      </header>

      <main className={cn('mx-auto w-full min-w-0 flex-1 px-4 py-6 sm:py-10', mainClassName ?? defaultMainClassName)}>{isHoldingContent ? <LoadingSkeleton rows={3} /> : children}</main>
    </div>
  )
}
