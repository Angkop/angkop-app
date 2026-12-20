import { useTranslations } from 'next-intl'
import { SkillsFields } from '@/components/profile-fields/skills-fields'
import { StepSection } from './step-section'

export function SkillsStep() {
  const translate = useTranslations('onboarding.skillsStep')

  return (
    <StepSection
      title={translate('title')}
      description={translate('description')}
    >
      <SkillsFields />
    </StepSection>
  )
}
