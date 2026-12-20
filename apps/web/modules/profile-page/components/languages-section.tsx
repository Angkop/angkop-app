import { Languages as LanguagesIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { SectionEmpty } from './section-empty'
import type { MeProfile } from '../types'

export function LanguagesSection({ languages }: { languages: MeProfile['languages'] }) {
  const translate = useTranslations('options.languageProficiencies')
  if (languages.length === 0) return <SectionEmpty section="languages" />

  return (
    <div className="flex flex-wrap gap-1.5">
      {languages.map((item, index) => (
        <Badge key={index} className="gap-1">
          <LanguagesIcon className="size-3" />
          {item.language}
          {item.proficiency ? ` · ${translate(item.proficiency)}` : ''}
        </Badge>
      ))}
    </div>
  )
}
