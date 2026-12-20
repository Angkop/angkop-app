import { ListChecks, Plus } from 'lucide-react'
import { useFieldArray, useFormContext } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { FIELD_TYPE } from '@/components/common/form/constants/field-type'
import { EmptyState } from '@/components/common/empty-state'
import { Button } from '@/components/ui/button'
import { useProfileOptions } from '@/hooks/use-profile-options'
import { EMPTY_SKILL, type ProfileFormValues } from '@/lib/profile-form'
import { RemoveEntryButton } from './entry'
import { ProfileField } from './profile-field'

// Skill, level, years and the remove button on one line from `sm` up; stacked on phones.
const SKILL_ROW_COLUMNS = 'gap-x-3 gap-y-2 sm:grid sm:grid-cols-[minmax(0,1fr)_10rem_6rem_1.75rem]'

export function SkillsFields() {
  const translate = useTranslations('profile.fields')
  const { skillLevels } = useProfileOptions()
  const { control } = useFormContext<ProfileFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'skills' })

  return (
    <div className="space-y-4">
      {fields.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={translate('noSkillsTitle')}
          description={translate('noSkillsDescription')}
        />
      ) : (
        <div>
          <div aria-hidden="true" className={`${SKILL_ROW_COLUMNS} hidden pb-2 text-xs text-muted-foreground sm:grid`}>
            <span>{translate('skill')}</span>
            <span>{translate('level')}</span>
            <span>{translate('years')}</span>
          </div>
          <div className="divide-y divide-border border-t border-border">
            {fields.map((field, index) => (
              <div key={field.id} className={`${SKILL_ROW_COLUMNS} grid grid-cols-[minmax(0,1fr)_auto] items-start py-3`}>
                <ProfileField
                  fieldType={FIELD_TYPE.TEXT_INPUT}
                  name={`skills.${index}.name`}
                  label={translate('skill')}
                  labelClassName="sm:sr-only"
                  placeholder={translate('skillPlaceholder')}
                />
                <div className="col-span-2 grid grid-cols-2 gap-3 sm:contents">
                  <ProfileField
                    fieldType={FIELD_TYPE.SELECT}
                    name={`skills.${index}.level`}
                    label={translate('level')}
                    labelClassName="sm:sr-only"
                    options={skillLevels}
                    placeholder={translate('select')}
                  />
                  <ProfileField
                    fieldType={FIELD_TYPE.NUMBER}
                    name={`skills.${index}.years`}
                    label={translate('years')}
                    labelClassName="sm:sr-only"
                    min={0}
                    step={0.5}
                    placeholder={translate('yearsPlaceholder')}
                  />
                </div>
                <div className="col-start-2 row-start-1 sm:col-start-4 sm:pt-1">
                  <RemoveEntryButton label={translate('removeSkill')} onRemove={() => remove(index)} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <Button type="button" variant="outline" size="sm" onClick={() => append(EMPTY_SKILL)}>
        <Plus className="size-3.5" />
        {translate('addSkill')}
      </Button>
    </div>
  )
}
