import { useFormContext } from 'react-hook-form'
import { CAREER_LEVEL_LABELS, EMPLOYMENT_TYPE_LABELS, WORK_SETUP_LABELS } from '@angkop/shared'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { ErrorMessage } from '@/components/error-message'
import { buildCompleteOnboardingInput, type ProfileFormValues } from '@/lib/profile-form'
import { formatSalaryRange } from '@/modules/profile-page/utils'
import { StepSection } from './step-section'

function listSection(value: string, label: string, items: string[]) {
  return { value, label: `${label} (${items.length})`, summary: items.join(', ') || 'None added' }
}

export function ReviewStep({ email, saveError }: { email: string; saveError?: { message: string } }) {
  const { watch } = useFormContext<ProfileFormValues>()
  // What will be saved: rows missing a required field are left out here just like they are on save.
  const { headline, careerLevel, location, skills, education, experience, certifications, projects, languages, preferences, resumeFileName } =
    buildCompleteOnboardingInput(watch())

  const preferenceSummary = [
    preferences.preferredLocations.length > 0 ? preferences.preferredLocations.join(', ') : null,
    preferences.preferredJobTypes.map((type) => EMPLOYMENT_TYPE_LABELS[type]).join(', '),
    preferences.workSetup ? WORK_SETUP_LABELS[preferences.workSetup] : null,
    formatSalaryRange(preferences.minimumSalary, preferences.maximumSalary),
    preferences.preferredIndustries.join(', '),
    preferences.willingToRelocate ? 'Willing to relocate' : null,
    preferences.willingToRemote ? 'Open to remote work' : null
  ].filter(Boolean)

  const sections = [
    {
      value: 'headline',
      label: 'Headline & career level',
      summary: [headline || 'Not set', careerLevel ? CAREER_LEVEL_LABELS[careerLevel] : null, location]
        .filter(Boolean)
        .join(' · ')
    },
    listSection('skills', 'Skills', skills.map((skill) => skill.name)),
    listSection('education', 'Education', education.map((entry) => entry.school)),
    listSection('experience', 'Experience', experience.map((entry) => `${entry.title} at ${entry.company}`)),
    listSection('certifications', 'Certifications', certifications.map((entry) => entry.name)),
    listSection('projects', 'Projects', projects.map((entry) => entry.name)),
    listSection('languages', 'Languages', languages.map((entry) => entry.language)),
    listSection('desired-roles', 'Desired roles', preferences.desiredRoles),
    {
      value: 'preferences',
      label: 'Job preferences',
      summary: preferenceSummary.join(' · ') || 'None added'
    },
    {
      value: 'resume',
      label: 'Resume',
      summary: resumeFileName || 'Not uploaded'
    }
  ]

  return (
    <StepSection
      title="Review"
      description="Here's what we'll use to start matching you. Everything here stays editable from Profile later."
    >
      <Card className="flex items-center justify-between p-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Signed in as</p>
          <p className="mt-1 text-sm text-foreground">{email}</p>
        </div>
        <Badge variant="outline">Connected</Badge>
      </Card>

      <Card className="px-4">
        <Accordion type="multiple" defaultValue={sections.map((section) => section.value)}>
          {sections.map((section) => (
            <AccordionItem key={section.value} value={section.value}>
              <AccordionTrigger className="font-medium text-foreground">{section.label}</AccordionTrigger>
              <AccordionContent>
                <p className="text-sm text-muted-foreground">{section.summary}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Card>

      {saveError ? <ErrorMessage>Could not save your profile: {saveError.message}</ErrorMessage> : null}
    </StepSection>
  )
}
