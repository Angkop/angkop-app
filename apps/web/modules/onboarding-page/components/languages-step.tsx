import { useTranslations } from 'next-intl'
import { LanguagesFields } from '@/components/profile-fields/languages-fields'
import { StepSection } from './step-section'

export function LanguagesStep() {
  const translate = useTranslations('onboarding.languagesStep')

  return (
    <StepSection title={translate('title')} description={translate('description')}>
      <LanguagesFields />
    </StepSection>
  )
}
