import { useTranslations } from 'next-intl'
import { BrandMark } from '@/components/brand-mark'
import { ErrorMessage } from '@/components/error-message'
import { Button } from '@/components/ui/button'
import { Highlighter } from '@/components/ui/highlighter'
import { cn } from '@/lib/utils'
import { BeaverStage } from './beaver-stage'
import { GoogleIcon } from './google-icon'
import { RISE } from './rise'
import { LanguageSwitcher } from '@/components/language-switcher'

export function SignInPanel({
  isLoading,
  error,
  onSignIn
}: {
  isLoading: boolean
  error: string | null
  onSignIn: () => void
}) {
  const translate = useTranslations('login')

  return (
    <main className="angkop-login relative flex min-h-screen flex-col overflow-hidden bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-7xl items-center gap-2.5 px-6 py-8 sm:px-12">
        <BrandMark className="size-9" />
        <span className="text-lg font-semibold tracking-tight">{translate('appName')}</span>
        <LanguageSwitcher className="ml-auto" />
      </header>

      {/* Bottom padding on small screens keeps the form clear of the stage below it: the scene plus
          the headroom its bubbles need above the beaver's head. */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center px-6 pb-[calc(min(80vw,30rem)*0.667+7rem)] sm:px-12 lg:pb-28">
        <div className="flex w-full max-w-2xl flex-col">
          <h1
            className={cn(
              RISE,
              'text-hero font-semibold tracking-tight'
            )}
          >
            <span className="sm:whitespace-nowrap">
              {translate.rich('headlineFirst', {
                highlight: (chunks) => (
                  <Highlighter animationDuration={1800} repeatInterval={5000}>
                    {chunks}
                  </Highlighter>
                )
              })}
            </span>
            <br />
            {translate('headlineSecond')}
          </h1>
          <p className={cn(RISE, 'mt-6 max-w-md text-lg text-muted-foreground [animation-delay:80ms]')}>
            {translate('description')}
          </p>

          <div className={cn(RISE, 'mt-10 flex max-w-sm flex-col gap-2 [animation-delay:160ms]')}>
            <Button
              variant="outline"
              className="h-12 w-full border-foreground/15 bg-background text-foreground shadow-sm hover:bg-accent/60"
              onClick={onSignIn}
              disabled={isLoading}
            >
              <GoogleIcon className="size-4" />
              {isLoading ? translate('signingIn') : translate('continueWithGoogle')}
            </Button>
            {error && <ErrorMessage>{error}</ErrorMessage>}
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute right-1/2 bottom-0 w-[80vw] max-w-[30rem] translate-x-1/2 animate-[angkop-peek_0.9s_cubic-bezier(0.22,1,0.36,1)_both] [animation-delay:150ms] lg:right-[5vw] lg:w-[min(46vw,700px,88vh)] lg:max-w-none lg:translate-x-0">
        <BeaverStage className="pt-28 lg:pt-0" />
      </div>
    </main>
  )
}
