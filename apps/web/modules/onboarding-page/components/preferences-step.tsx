import { useTranslations } from 'next-intl'
import { PreferencesFields } from '@/components/profile-fields/preferences-fields'
import { StepSection } from './step-section'

export function PreferencesStep() {
  const translate = useTranslations('onboarding.preferencesStep')

  return (
    <StepSection
      title={translate('title')}
      description={translate('description')}
    >
      <PreferencesFields />
    </StepSection>
  )
}
