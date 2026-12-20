import { useCallback } from 'react'
import { useTranslations } from 'next-intl'
import { getApiErrorCode, isNetworkError } from '@/lib/api-error'

export function useErrorDescription() {
  const translate = useTranslations('errors')

  return useCallback(
    (error: Error | null | undefined) => {
      if (!error) return translate('generic')
      const code = getApiErrorCode(error)
      if (code) return translate(`codes.${code}`)
      if (isNetworkError(error)) return translate('network')
      return translate('generic')
    },
    [translate]
  )
}
