import { useFormContext } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { ErrorMessage } from '@/components/error-message'
import { useErrorDescription } from '@/hooks/use-error-description'
import type { ProfileFormValues } from '@/lib/profile-form'
import { StepSection } from './step-section'

function collectFilled<Item>(items: Item[], readName: (item: Item) => string): string[] {
  const names: string[] = []
  for (const item of items) {
    const name = readName(item).trim()
    if (name) names.push(name)
  }
  return names
}

export function ReviewStep({ email, saveError }: { email: string; saveError?: Error }) {
  const translate = useTranslations()
  const describeError = useErrorDescription()
  const { watch } = useFormContext<ProfileFormValues>()
  const {
    headline,
    careerLevel,
    location,
    skills,
    education,
    experience,
    certifications,
    projects,
    preferences,
    resumeFileName
  } = watch()

  const noneAdded = translate('onboarding.review.noneAdded')
  const skillNames = collectFilled(skills, (skill) => skill.name)
  const schoolNames = collectFilled(education, (entry) => entry.school)
  const headlineParts = [headline || translate('onboarding.review.notSet')]
  if (careerLevel) headlineParts.push(translate(`options.careerLevels.${careerLevel}`))
  if (location) headlineParts.push(location)

  const sections = [
    {
      value: 'headline',
      label: translate('onboarding.review.headline'),
      summary: headlineParts.join(' · ')
    },
    {
      value: 'skills',
      label: translate('onboarding.review.skills', { count: skillNames.length }),
      summary: skillNames.length > 0 ? skillNames.join(', ') : noneAdded
    },
    {
      value: 'education',
      label: translate('onboarding.review.education', { count: schoolNames.length }),
      summary: schoolNames.length > 0 ? schoolNames.join(', ') : noneAdded
    },
    {
      value: 'experience',
      label: translate('onboarding.review.experience', { count: experience.length }),
      summary:
        experience.length > 0
          ? experience
              .map((entry) =>
                translate('onboarding.review.roleAtCompany', { title: entry.title, company: entry.company })
              )
              .join(', ')
          : noneAdded
    },
    {
      value: 'certifications',
      label: translate('onboarding.review.certifications', { count: certifications.length }),
      summary: certifications.length > 0 ? certifications.map((entry) => entry.name).join(', ') : noneAdded
    },
    {
      value: 'projects',
      label: translate('onboarding.review.projects', { count: projects.length }),
      summary: projects.length > 0 ? projects.map((entry) => entry.name).join(', ') : noneAdded
    },
    {
      value: 'preferences',
      label: translate('onboarding.review.desiredRoles', { count: preferences.desiredRoles.length }),
      summary: preferences.desiredRoles.length > 0 ? preferences.desiredRoles.join(', ') : noneAdded
    },
    {
      value: 'resume',
      label: translate('onboarding.review.resume'),
      summary: resumeFileName || translate('onboarding.review.notUploaded')
    }
  ]

  return (
    <StepSection title={translate('onboarding.review.title')} description={translate('onboarding.review.description')}>
      <Card className='flex items-center justify-between p-3'>
        <div>
          <p className='text-xs font-medium text-muted-foreground'>{translate('onboarding.review.signedInAs')}</p>
          <p className='mt-1 text-sm text-foreground'>{email}</p>
        </div>
        <Badge variant='outline'>{translate('onboarding.review.connected')}</Badge>
      </Card>

      <Card className='px-4'>
        <Accordion type='multiple' defaultValue={sections.map((section) => section.value)}>
          {sections.map((section) => (
            <AccordionItem key={section.value} value={section.value}>
              <AccordionTrigger className='font-medium text-foreground'>{section.label}</AccordionTrigger>
              <AccordionContent>
                <p className='text-sm text-muted-foreground'>{section.summary}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Card>

      {saveError ? (
        <ErrorMessage>
          {translate('onboarding.review.saveFailed')} {describeError(saveError)}
        </ErrorMessage>
      ) : null}
    </StepSection>
  )
}
