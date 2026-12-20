import { useTranslations } from 'next-intl'
import { FIELD_TYPE } from '@/components/common/form/constants/field-type'
import { useProfileOptions } from '@/hooks/use-profile-options'
import { ProfileField } from './profile-field'

export function AboutFields() {
  const translate = useTranslations('profile.fields')
  const { careerLevels } = useProfileOptions()

  return (
    <>
      <ProfileField
        fieldType={FIELD_TYPE.TEXT_INPUT}
        name="headline"
        label={translate('headline')}
        orientation="horizontal"
        placeholder={translate('headlinePlaceholder')}
      />
      <ProfileField
        fieldType={FIELD_TYPE.SELECT}
        name="careerLevel"
        label={translate('careerLevel')}
        orientation="horizontal"
        options={careerLevels}
        placeholder={translate('selectOne')}
      />
      <ProfileField
        fieldType={FIELD_TYPE.TEXT_INPUT}
        name="location"
        label={translate('location')}
        orientation="horizontal"
        placeholder={translate('locationPlaceholder')}
      />
      <ProfileField
        fieldType={FIELD_TYPE.MULTILINE_TEXT_INPUT}
        name="about"
        label={translate('about')}
        orientation="horizontal"
        placeholder={translate('aboutPlaceholder')}
      />
    </>
  )
}
