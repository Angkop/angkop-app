import { Plus } from 'lucide-react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { FIELD_TYPE } from '@/components/common/form/constants/field-type'
import { Button } from '@/components/ui/button'
import { useProfileOptions } from '@/hooks/use-profile-options'
import { EMPTY_EXPERIENCE, type ProfileFormValues } from '@/lib/profile-form'
import { Entry, EntryList } from './entry'
import { ProfileField } from './profile-field'

// One row per component so toggling "Current" only re-renders that row, not the whole list.
function ExperienceRow({ index, onRemove }: { index: number; onRemove: () => void }) {
  const translate = useTranslations('profile.fields')
  const { employmentTypes } = useProfileOptions()
  const { control, setValue } = useFormContext<ProfileFormValues>()
  const isCurrent = useWatch({ control, name: `experience.${index}.current` })

  return (
    <Entry title={translate('experienceEntry', { number: index + 1 })} removeLabel={translate('removeExperience')} onRemove={onRemove}>
      <div className="grid gap-4 sm:grid-cols-2">
        <ProfileField
          fieldType={FIELD_TYPE.TEXT_INPUT}
          name={`experience.${index}.title`}
          label={translate('jobTitle')}
          placeholder={translate('jobTitlePlaceholder')}
        />
        <ProfileField
          fieldType={FIELD_TYPE.TEXT_INPUT}
          name={`experience.${index}.company`}
          label={translate('company')}
          placeholder={translate('companyPlaceholder')}
        />
        <ProfileField
          fieldType={FIELD_TYPE.TEXT_INPUT}
          name={`experience.${index}.location`}
          label={translate('experienceLocation')}
          placeholder={translate('experienceLocationPlaceholder')}
        />
        <ProfileField
          fieldType={FIELD_TYPE.SELECT}
          name={`experience.${index}.employmentType`}
          label={translate('employmentType')}
          options={employmentTypes}
          placeholder={translate('selectOne')}
        />
      </div>
      <div className="space-y-2.5">
        <div className="grid gap-4 sm:grid-cols-2">
          <ProfileField
            fieldType={FIELD_TYPE.MONTH}
            name={`experience.${index}.startDate`}
            label={translate('startDate')}
          />
          <ProfileField
            fieldType={FIELD_TYPE.MONTH}
            name={`experience.${index}.endDate`}
            label={translate('endDate')}
            disabled={isCurrent}
          />
        </div>
        <ProfileField
          fieldType={FIELD_TYPE.CHECKBOX}
          name={`experience.${index}.current`}
          label={translate('currentlyWorking')}
          // A current role has no end date — clear it so a stale one doesn't linger.
          onValueChange={(checked) => {
            if (checked === true) setValue(`experience.${index}.endDate`, '')
          }}
        />
      </div>
      <ProfileField
        fieldType={FIELD_TYPE.MULTILINE_TEXT_INPUT}
        name={`experience.${index}.description`}
        label={translate('description')}
        rows={2}
        placeholder={translate('experienceDescriptionPlaceholder')}
      />
    </Entry>
  )
}

export function ExperienceFields() {
  const { control } = useFormContext<ProfileFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'experience' })
  const translate = useTranslations('profile.fields')

  return (
    <div className="space-y-4">
      <EntryList>
        {fields.map((field, index) => (
          <ExperienceRow key={field.id} index={index} onRemove={() => remove(index)} />
        ))}
      </EntryList>
      <Button type="button" variant="outline" size="sm" onClick={() => append(EMPTY_EXPERIENCE)}>
        <Plus className="size-3.5" />
        {translate('addExperience')}
      </Button>
    </div>
  )
}
