import { useTranslations } from 'next-intl'
import { CertificationsFields } from '@/components/profile-fields/certifications-fields'
import { StepSection } from './step-section'

export function CertificationsStep() {
  const translate = useTranslations('onboarding.certificationsStep')

  return (
    <StepSection
      title={translate('title')}
      description={translate('description')}
    >
      <CertificationsFields />
    </StepSection>
  )
}
