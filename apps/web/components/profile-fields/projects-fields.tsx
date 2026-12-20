import { Plus } from 'lucide-react'
import { useFieldArray, useFormContext } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { FIELD_TYPE } from '@/components/common/form/constants/field-type'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { EMPTY_PROJECT, type ProfileFormValues } from '@/lib/profile-form'
import { ChipListField } from './chip-list-field'
import { Entry, EntryList } from './entry'
import { ProfileField } from './profile-field'

export function ProjectsFields() {
  const translate = useTranslations('profile.fields')
  const { control } = useFormContext<ProfileFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'projects' })

  return (
    <div className="space-y-4">
      <EntryList>
        {fields.map((field, index) => (
          <Entry
            key={field.id}
            title={translate('projectEntry', { number: index + 1 })}
            removeLabel={translate('removeProject')}
            onRemove={() => remove(index)}
          >
            <ProfileField
              fieldType={FIELD_TYPE.TEXT_INPUT}
              name={`projects.${index}.name`}
              label={translate('projectName')}
              placeholder={translate('projectNamePlaceholder')}
            />
            <ProfileField
              fieldType={FIELD_TYPE.MULTILINE_TEXT_INPUT}
              name={`projects.${index}.description`}
              label={translate('description')}
              rows={2}
              placeholder={translate('projectDescriptionPlaceholder')}
            />
            <div className="space-y-1.5">
              <Label className="text-xs font-normal text-muted-foreground">{translate('technologies')}</Label>
              <ChipListField name={`projects.${index}.technologies`} placeholder={translate('technologiesPlaceholder')} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ProfileField
                fieldType={FIELD_TYPE.TEXT_INPUT}
                name={`projects.${index}.url`}
                label={translate('link')}
                placeholder={translate('linkPlaceholder')}
              />
              <div className="grid grid-cols-2 gap-4">
                <ProfileField
                  fieldType={FIELD_TYPE.MONTH}
                  name={`projects.${index}.startDate`}
                  label={translate('startDate')}
                />
                <ProfileField
                  fieldType={FIELD_TYPE.MONTH}
                  name={`projects.${index}.endDate`}
                  label={translate('endDate')}
                />
              </div>
            </div>
          </Entry>
        ))}
      </EntryList>
      <Button type="button" variant="outline" size="sm" onClick={() => append(EMPTY_PROJECT)}>
        <Plus className="size-3.5" />
        {translate('addProject')}
      </Button>
    </div>
  )
}
