import { FileText } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { SectionEmpty } from './section-empty'
import { formatPesoAmount } from '../utils'
import type { MeProfile } from '../types'

export function PreferencesSection({
  preferences,
  resumeFileName
}: {
  preferences: MeProfile['preferences']
  resumeFileName: string | null | undefined
}) {
  const translate = useTranslations()
  const formatter = useFormatter()
  const minimumSalary = preferences?.minimumSalary ?? null
  const maximumSalary = preferences?.maximumSalary ?? null
  let salaryRange: string | null = null
  if (minimumSalary !== null && maximumSalary !== null) {
    salaryRange = translate('profile.view.salaryRange', {
      minimum: formatPesoAmount(formatter, minimumSalary),
      maximum: formatPesoAmount(formatter, maximumSalary)
    })
  } else if (minimumSalary !== null || maximumSalary !== null) {
    salaryRange = formatPesoAmount(formatter, minimumSalary ?? maximumSalary ?? 0)
  }

  return (
    <div>
      {preferences && preferences.desiredRoles.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {preferences.desiredRoles.map((role) => (
            <Badge key={role}>
              {role}
            </Badge>
          ))}
        </div>
      ) : (
        <SectionEmpty section="desiredRoles" />
      )}

      {preferences ? (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-4 text-sm text-muted-foreground">
          {preferences.preferredLocations.length > 0 ? (
            <span>
              {translate('profile.view.locations', {
                value: formatter.list(preferences.preferredLocations)
              })}
            </span>
          ) : null}
          {preferences.workSetup ? (
            <span>
              {translate('profile.view.setup', {
                value: translate(`options.workSetups.${preferences.workSetup}`)
              })}
            </span>
          ) : null}
          {salaryRange ? <span>{translate('profile.view.salary', { value: salaryRange })}</span> : null}
          <span>
            {translate('profile.view.relocate', {
              value: preferences.willingToRelocate ? translate('profile.view.yes') : translate('profile.view.no')
            })}
          </span>
          <span>
            {translate('profile.view.remote', {
              value: preferences.willingToRemote ? translate('profile.view.yes') : translate('profile.view.no')
            })}
          </span>
        </div>
      ) : null}

      <div className="mt-4 flex items-center gap-2 border-t border-border pt-4 text-sm text-foreground">
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        {resumeFileName || translate('profile.view.noResume')}
      </div>
    </div>
  )
}
