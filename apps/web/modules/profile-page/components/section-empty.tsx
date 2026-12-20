import { useTranslations, type Messages } from 'next-intl'

export function SectionEmpty({ section }: { section: keyof Messages['profile']['empty'] }) {
  const translate = useTranslations('profile.empty')

  return <p className='text-sm text-muted-foreground'>{translate(section)}</p>
}
