'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Languages } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { LOCALES, type Locale } from '@/i18n/config'
import { saveLocale } from '@/i18n/locale-actions'
import { cn } from '@/lib/utils'

export function LanguageSwitcher({ className }: { className?: string }) {
  const translate = useTranslations('languageSwitcher')
  const currentLocale = useLocale()
  const router = useRouter()
  const [isSaving, startSaving] = useTransition()

  function handleSelect(locale: Locale) {
    if (locale === currentLocale) return
    startSaving(async () => {
      try {
        await saveLocale(locale)
        router.refresh()
      } catch {
        toast.error(translate('saveFailed'), { description: translate('saveFailedDescription') })
      }
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type='button'
          variant='ghost'
          size='sm'
          disabled={isSaving}
          aria-label={translate('changeLanguage')}
          className={cn('min-h-11 gap-1.5 px-2', className)}
        >
          <Languages className='size-4' />
          <span className='hidden text-xs font-normal sm:inline lg:hidden xl:inline'>{translate(`names.${currentLocale}`)}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' aria-label={translate('changeLanguage')}>
        {LOCALES.map((locale) => (
          <DropdownMenuItem key={locale} lang={locale} onSelect={() => handleSelect(locale)}>
            <Check className={cn('size-4', locale === currentLocale ? 'opacity-100' : 'opacity-0')} />
            {translate(`names.${locale}`)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
