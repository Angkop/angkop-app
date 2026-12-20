import { useTranslations } from 'next-intl'
import { ProjectsFields } from '@/components/profile-fields/projects-fields'
import { StepSection } from './step-section'

export function ProjectsStep() {
  const translate = useTranslations('onboarding.projectsStep')

  return (
    <StepSection
      title={translate('title')}
      description={translate('description')}
    >
      <ProjectsFields />
    </StepSection>
  )
}
