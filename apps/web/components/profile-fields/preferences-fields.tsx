import { Controller, useFormContext } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { FIELD_TYPE } from '@/components/common/form/constants/field-type'
import { Label } from '@/components/ui/label'
import { useProfileOptions } from '@/hooks/use-profile-options'
import type { ProfileFormValues } from '@/lib/profile-form'
import { ChipListField } from './chip-list-field'
import { ProfileField } from './profile-field'
import { ToggleChip } from './toggle-chip'
import { EMPLOYMENT_TYPES } from '@/constants/profile-form'

export function PreferencesFields() {
  const translate = useTranslations('profile.fields')
  const translateOption = useTranslations('options.employmentTypes')
  const { workSetups } = useProfileOptions()
  const { control } = useFormContext<ProfileFormValues>()

  return (
    <>
      <div className="space-y-1.5">
        <Label className="text-xs font-normal text-muted-foreground">{translate('desiredRoles')}</Label>
        <div className="rounded-lg border border-border p-4">
          <ChipListField name="preferences.desiredRoles" placeholder={translate('desiredRolesPlaceholder')} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-normal text-muted-foreground">{translate('preferredLocations')}</Label>
        <div className="rounded-lg border border-border p-4">
          <ChipListField name="preferences.preferredLocations" placeholder={translate('preferredLocationsPlaceholder')} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-normal text-muted-foreground">{translate('jobTypes')}</Label>
        <Controller
          control={control}
          name="preferences.preferredJobTypes"
          render={({ field }) => (
            <div className="flex flex-wrap gap-2">
              {EMPLOYMENT_TYPES.map((value) => (
                <ToggleChip
                  key={value}
                  label={translateOption(value)}
                  selected={field.value.includes(value)}
                  onToggle={() =>
                    field.onChange(
                      field.value.includes(value)
                        ? field.value.filter((type) => type !== value)
                        : [...field.value, value]
                    )
                  }
                />
              ))}
            </div>
          )}
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-normal text-muted-foreground">{translate('preferredIndustries')}</Label>
        <div className="rounded-lg border border-border p-4">
          <ChipListField name="preferences.preferredIndustries" placeholder={translate('preferredIndustriesPlaceholder')} />
        </div>
      </div>

      <div className="space-y-4">
        <ProfileField
          fieldType={FIELD_TYPE.SELECT}
          name="preferences.workSetup"
          label={translate('workSetup')}
          orientation="horizontal"
          options={workSetups}
          placeholder={translate('selectOne')}
        />
        <ProfileField
          fieldType={FIELD_TYPE.AMOUNT}
          name="preferences.minimumSalary"
          label={translate('minimumSalary')}
          orientation="horizontal"
          placeholder={translate('minimumSalaryPlaceholder')}
        />
        <ProfileField
          fieldType={FIELD_TYPE.AMOUNT}
          name="preferences.maximumSalary"
          label={translate('maximumSalary')}
          orientation="horizontal"
          placeholder={translate('maximumSalaryPlaceholder')}
        />
        <ProfileField
          fieldType={FIELD_TYPE.SWITCH}
          name="preferences.willingToRelocate"
          label={translate('willingToRelocate')}
        />
        <ProfileField fieldType={FIELD_TYPE.SWITCH} name="preferences.willingToRemote" label={translate('openToRemote')} />
      </div>
    </>
  )
}
