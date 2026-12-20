import { Plus } from 'lucide-react'
import { useFieldArray, useFormContext } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { FIELD_TYPE } from '@/components/common/form/constants/field-type'
import { Button } from '@/components/ui/button'
import { useProfileOptions } from '@/hooks/use-profile-options'
import { EMPTY_LANGUAGE, type ProfileFormValues } from '@/lib/profile-form'
import { Entry, EntryList } from './entry'
import { ProfileField } from './profile-field'

export function LanguagesFields() {
  const translate = useTranslations('profile.fields')
  const { languageProficiencies } = useProfileOptions()
  const { control } = useFormContext<ProfileFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'languages' })

  return (
    <div className="space-y-4">
      <EntryList>
        {fields.map((field, index) => (
          <Entry
            key={field.id}
            title={translate('languageEntry', { number: index + 1 })}
            removeLabel={translate('removeLanguage')}
            onRemove={() => remove(index)}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <ProfileField
                fieldType={FIELD_TYPE.TEXT_INPUT}
                name={`languages.${index}.language`}
                label={translate('language')}
                placeholder={translate('languagePlaceholder')}
              />
              <ProfileField
                fieldType={FIELD_TYPE.SELECT}
                name={`languages.${index}.proficiency`}
                label={translate('proficiency')}
                options={languageProficiencies}
                placeholder={translate('selectOne')}
              />
            </div>
          </Entry>
        ))}
      </EntryList>
      <Button type="button" variant="outline" size="sm" onClick={() => append(EMPTY_LANGUAGE)}>
        <Plus className="size-3.5" />
        {translate('addLanguage')}
      </Button>
    </div>
  )
}
