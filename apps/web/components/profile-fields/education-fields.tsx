import { Plus } from 'lucide-react'
import { useFieldArray, useFormContext } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { FIELD_TYPE } from '@/components/common/form/constants/field-type'
import { Button } from '@/components/ui/button'
import { EMPTY_EDUCATION, type ProfileFormValues } from '@/lib/profile-form'
import { Entry, EntryList } from './entry'
import { ProfileField } from './profile-field'

export function EducationFields() {
  const translate = useTranslations('profile.fields')
  const { control } = useFormContext<ProfileFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'education' })

  return (
    <div className="space-y-4">
      <EntryList>
        {fields.map((field, index) => (
          <Entry
            key={field.id}
            title={translate('educationEntry', { number: index + 1 })}
            removeLabel={translate('removeEducation')}
            onRemove={() => remove(index)}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <ProfileField
                fieldType={FIELD_TYPE.TEXT_INPUT}
                name={`education.${index}.school`}
                label={translate('school')}
                placeholder={translate('schoolPlaceholder')}
              />
              <ProfileField
                fieldType={FIELD_TYPE.TEXT_INPUT}
                name={`education.${index}.degree`}
                label={translate('degree')}
                placeholder={translate('degreePlaceholder')}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ProfileField
                fieldType={FIELD_TYPE.TEXT_INPUT}
                name={`education.${index}.fieldOfStudy`}
                label={translate('fieldOfStudy')}
                placeholder={translate('fieldOfStudyPlaceholder')}
              />
              <div className="grid grid-cols-2 gap-4">
                <ProfileField
                  fieldType={FIELD_TYPE.TEXT_INPUT}
                  name={`education.${index}.startYear`}
                  label={translate('startYear')}
                  inputType="number"
                  placeholder="2022"
                />
                <ProfileField
                  fieldType={FIELD_TYPE.TEXT_INPUT}
                  name={`education.${index}.endYear`}
                  label={translate('endYear')}
                  inputType="number"
                  placeholder="2026"
                />
              </div>
            </div>
            <ProfileField
              fieldType={FIELD_TYPE.MULTILINE_TEXT_INPUT}
              name={`education.${index}.description`}
              label={translate('description')}
              rows={2}
              placeholder={translate('educationDescriptionPlaceholder')}
            />
          </Entry>
        ))}
      </EntryList>
      <Button type="button" variant="outline" size="sm" onClick={() => append(EMPTY_EDUCATION)}>
        <Plus className="size-3.5" />
        {translate('addEducation')}
      </Button>
    </div>
  )
}
