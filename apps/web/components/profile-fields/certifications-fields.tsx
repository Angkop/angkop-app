import { Plus } from 'lucide-react'
import { useFieldArray, useFormContext } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { FIELD_TYPE } from '@/components/common/form/constants/field-type'
import { Button } from '@/components/ui/button'
import { EMPTY_CERTIFICATION, type ProfileFormValues } from '@/lib/profile-form'
import { Entry, EntryList } from './entry'
import { ProfileField } from './profile-field'

export function CertificationsFields() {
  const translate = useTranslations('profile.fields')
  const { control } = useFormContext<ProfileFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'certifications' })

  return (
    <div className="space-y-4">
      <EntryList>
        {fields.map((field, index) => (
          <Entry
            key={field.id}
            title={translate('certificationEntry', { number: index + 1 })}
            removeLabel={translate('removeCertification')}
            onRemove={() => remove(index)}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <ProfileField
                fieldType={FIELD_TYPE.TEXT_INPUT}
                name={`certifications.${index}.name`}
                label={translate('certificationName')}
                placeholder={translate('certificationNamePlaceholder')}
              />
              <ProfileField
                fieldType={FIELD_TYPE.TEXT_INPUT}
                name={`certifications.${index}.issuer`}
                label={translate('issuer')}
                placeholder={translate('issuerPlaceholder')}
              />
              <ProfileField
                fieldType={FIELD_TYPE.MONTH}
                name={`certifications.${index}.issueDate`}
                label={translate('issueDate')}
              />
              <ProfileField
                fieldType={FIELD_TYPE.MONTH}
                name={`certifications.${index}.expirationDate`}
                label={translate('expirationDate')}
              />
              <ProfileField
                fieldType={FIELD_TYPE.TEXT_INPUT}
                name={`certifications.${index}.credentialId`}
                label={translate('credentialId')}
              />
              <ProfileField
                fieldType={FIELD_TYPE.TEXT_INPUT}
                name={`certifications.${index}.credentialUrl`}
                label={translate('credentialUrl')}
                placeholder={translate('linkPlaceholder')}
              />
            </div>
          </Entry>
        ))}
      </EntryList>
      <Button type="button" variant="outline" size="sm" onClick={() => append(EMPTY_CERTIFICATION)}>
        <Plus className="size-3.5" />
        {translate('addCertification')}
      </Button>
    </div>
  )
}
