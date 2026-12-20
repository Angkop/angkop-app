import { useTranslations } from 'next-intl'
import { ExperienceFields } from '@/components/profile-fields/experience-fields'
import { StepSection } from './step-section'

export function ExperienceStep() {
  const translate = useTranslations('onboarding.experienceStep')

  return (
    <StepSection
      title={translate('title')}
      description={translate('description')}
    >
      <ExperienceFields />
    </StepSection>
  )
}
