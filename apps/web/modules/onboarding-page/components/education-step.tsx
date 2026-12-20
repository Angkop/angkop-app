import { useTranslations } from 'next-intl'
import { EducationFields } from '@/components/profile-fields/education-fields'
import { StepSection } from './step-section'

export function EducationStep() {
  const translate = useTranslations('onboarding.educationStep')

  return (
    <StepSection
      title={translate('title')}
      description={translate('description')}
    >
      <EducationFields />
    </StepSection>
  )
}
