import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import type { FieldOption } from '@/components/common/form/types'
import {
  CAREER_LEVELS,
  EMPLOYMENT_TYPES,
  LANGUAGE_PROFICIENCIES,
  SKILL_LEVELS,
  WORK_SETUPS
} from '@/constants/profile-form'

export function useProfileOptions() {
  const translate = useTranslations('options')

  return useMemo(() => {
    const careerLevels: FieldOption[] = CAREER_LEVELS.map((value) => ({
      value,
      label: translate(`careerLevels.${value}`)
    }))
    const workSetups: FieldOption[] = WORK_SETUPS.map((value) => ({
      value,
      label: translate(`workSetups.${value}`)
    }))
    const employmentTypes: FieldOption[] = EMPLOYMENT_TYPES.map((value) => ({
      value,
      label: translate(`employmentTypes.${value}`)
    }))
    const skillLevels: FieldOption[] = SKILL_LEVELS.map((value) => ({
      value,
      label: translate(`skillLevels.${value}`)
    }))
    const languageProficiencies: FieldOption[] = LANGUAGE_PROFICIENCIES.map((value) => ({
      value,
      label: translate(`languageProficiencies.${value}`)
    }))
    return { careerLevels, workSetups, employmentTypes, skillLevels, languageProficiencies }
  }, [translate])
}
