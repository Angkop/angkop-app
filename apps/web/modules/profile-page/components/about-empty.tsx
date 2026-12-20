import { useTranslations } from 'next-intl'

export function AboutEmpty() {
  const translate = useTranslations('profile')

  return <p className='text-sm text-muted-foreground'>{translate('aboutEmpty')}</p>
}
