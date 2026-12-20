'use client'

import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { FormProvider } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { BrandMark } from '@/components/brand-mark'
import { Button } from '@/components/ui/button'
import { PageLoader } from '@/components/page-loader'
import { useOnboardingWizard } from './hooks/use-onboarding-wizard'
import { SidebarNav } from './components/sidebar-nav'
import { AboutStep } from './components/about-step'
import { SkillsStep } from './components/skills-step'
import { EducationStep } from './components/education-step'
import { ExperienceStep } from './components/experience-step'
import { CertificationsStep } from './components/certifications-step'
import { ProjectsStep } from './components/projects-step'
import { LanguagesStep } from './components/languages-step'
import { PreferencesStep } from './components/preferences-step'
import { ReviewStep } from './components/review-step'
import { STEPS } from './constants'

export function OnboardingPage() {
  const translate = useTranslations('onboarding')
  const wizard = useOnboardingWizard()

  if (wizard.isChecking) return <PageLoader label={translate('settingUp')} />

  return (
    // relative so the absolutely positioned sr-only labels inside the scroller are clipped by this
    // overflow-hidden root, instead of stretching the document and scrolling the whole page.
    <div className="relative grid h-dvh overflow-hidden bg-background lg:grid-cols-[380px_1fr]">
      <SidebarNav
        step={wizard.step}
        onStepClick={wizard.setStep}
        disabled={wizard.isSaving}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-6 py-4 sm:px-10">
          <div className="flex items-center gap-2 lg:hidden">
            <BrandMark className="size-6" />
            <span className="text-sm text-muted-foreground">
              {translate('stepOfTotal', { step: wizard.step + 1, total: STEPS.length })}
            </span>
          </div>
          <span className="hidden text-sm font-medium text-foreground lg:inline">
            {translate(`steps.${wizard.activeStep.id}`)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={wizard.handleSkip}
            disabled={wizard.isSaving}
          >
            {wizard.isSaving ? translate('saving') : translate('skip')}
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-2xl px-6 py-10 sm:px-10">
            <FormProvider {...wizard.form}>
              {wizard.activeStep.id === 'about' ? (
                <AboutStep
                  email={wizard.email}
                  name={wizard.name}
                  onImportParsedResume={wizard.importParsedResume}
                />
              ) : null}

              {wizard.activeStep.id === 'skills' ? <SkillsStep /> : null}
              {wizard.activeStep.id === 'education' ? <EducationStep /> : null}
              {wizard.activeStep.id === 'experience' ? <ExperienceStep /> : null}
              {wizard.activeStep.id === 'certifications' ? <CertificationsStep /> : null}
              {wizard.activeStep.id === 'projects' ? <ProjectsStep /> : null}
              {wizard.activeStep.id === 'languages' ? <LanguagesStep /> : null}
              {wizard.activeStep.id === 'preferences' ? <PreferencesStep /> : null}

              {wizard.activeStep.id === 'review' ? (
                <ReviewStep email={wizard.email} saveError={wizard.saveError} />
              ) : null}
            </FormProvider>
          </div>
        </div>

        <div className="shrink-0 border-t border-border">
          <div className="flex items-center justify-end gap-2 px-6 py-4 sm:px-10">
            <Button
              type="button"
              variant="ghost"
              onClick={wizard.goBack}
              disabled={wizard.step === 0 || wizard.isSaving}
            >
              <ArrowLeft className="size-4" />
              {translate('back')}
            </Button>
            {wizard.step === STEPS.length - 1 ? (
              <Button type="button" onClick={wizard.handleFinish} disabled={wizard.isSaving}>
                {wizard.isSaving ? translate('saving') : translate('finish')}
                <Check className="size-4" />
              </Button>
            ) : (
              <Button type="button" onClick={wizard.goNext} disabled={wizard.isSaving}>
                {translate('continue')}
                <ArrowRight className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
