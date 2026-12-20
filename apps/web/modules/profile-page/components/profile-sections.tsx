import type { ReactNode } from 'react'
import { useTranslations, type Messages } from 'next-intl'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { ExperienceSection } from './experience-section'
import { EducationSection } from './education-section'
import { SkillsSection } from './skills-section'
import { CertificationsSection } from './certifications-section'
import { ProjectsSection } from './projects-section'
import { LanguagesSection } from './languages-section'
import { PreferencesSection } from './preferences-section'
import { AboutEmpty } from './about-empty'
import type { MeProfile } from '../types'

type ProfileSectionKey = keyof Messages['profile']['sections']

type ProfileSectionDef = {
  value: ProfileSectionKey
  // Shown in parentheses after the title when set.
  count?: (profile: MeProfile | null) => number
  render: (profile: MeProfile | null) => ReactNode
}

const PROFILE_SECTIONS: ProfileSectionDef[] = [
  {
    value: 'about',
    render: (profile) =>
      profile?.about ? (
        <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">{profile.about}</p>
      ) : (
        <AboutEmpty />
      )
  },
  {
    value: 'experience',
    render: (profile) => <ExperienceSection experience={profile?.experience ?? []} />
  },
  {
    value: 'education',
    render: (profile) => <EducationSection education={profile?.education ?? []} />
  },
  {
    value: 'skills',
    count: (profile) => profile?.skills.length ?? 0,
    render: (profile) => <SkillsSection skills={profile?.skills ?? []} />
  },
  {
    value: 'certifications',
    count: (profile) => profile?.certifications.length ?? 0,
    render: (profile) => <CertificationsSection certifications={profile?.certifications ?? []} />
  },
  {
    value: 'projects',
    count: (profile) => profile?.projects.length ?? 0,
    render: (profile) => <ProjectsSection projects={profile?.projects ?? []} />
  },
  {
    value: 'languages',
    count: (profile) => profile?.languages.length ?? 0,
    render: (profile) => <LanguagesSection languages={profile?.languages ?? []} />
  },
  {
    value: 'preferences',
    render: (profile) => (
      <PreferencesSection preferences={profile?.preferences ?? null} resumeFileName={profile?.resumeFileName} />
    )
  }
]

export function ProfileSections({ profile }: { profile: MeProfile | null }) {
  const translate = useTranslations('profile')

  return (
    <Accordion type="multiple" defaultValue={['about']} className="mt-4 rounded-lg border border-border px-5">
      {PROFILE_SECTIONS.map((section) => (
        <AccordionItem key={section.value} value={section.value}>
          <AccordionTrigger className="font-display font-medium text-foreground">
            {section.count
              ? translate('sectionWithCount', {
                  title: translate(`sections.${section.value}`),
                  count: section.count(profile)
                })
              : translate(`sections.${section.value}`)}
          </AccordionTrigger>
          <AccordionContent>{section.render(profile)}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
