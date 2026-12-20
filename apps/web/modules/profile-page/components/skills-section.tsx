import { useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { SectionEmpty } from './section-empty'
import type { MeProfile } from '../types'

export function SkillsSection({ skills }: { skills: MeProfile['skills'] }) {
  const translate = useTranslations()
  if (skills.length === 0) return <SectionEmpty section="skills" />

  return (
    <ul className="flex flex-wrap gap-2">
      {skills.map((skill) => {
        const detailParts: string[] = []
        if (skill.level) detailParts.push(translate(`options.skillLevels.${skill.level}`))
        if (skill.years) detailParts.push(translate('profile.view.yearsOfExperience', { years: skill.years }))
        const detail = detailParts.join(' · ')

        return (
          <li key={skill.name}>
            <Badge className="gap-1.5 py-1 font-medium text-foreground">
              {skill.name}
              {detail ? <span className="font-normal text-muted-foreground">{detail}</span> : null}
            </Badge>
          </li>
        )
      })}
    </ul>
  )
}
