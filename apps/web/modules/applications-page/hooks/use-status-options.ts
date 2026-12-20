import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { STATUS_ORDER } from '../constants'

export function useStatusOptions() {
  const translate = useTranslations('options.applicationStatuses')

  return useMemo(() => STATUS_ORDER.map((status) => ({ value: status, label: translate(status) })), [translate])
}
