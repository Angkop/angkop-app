import { useCallback } from 'react'
import { useMessages, useTranslations, type Messages } from 'next-intl'

type ValidationKey = keyof Messages['validation']

function isValidationKey(validation: Messages['validation'], value: string): value is ValidationKey {
  return Object.hasOwn(validation, value)
}

export function useValidationMessage() {
  const translate = useTranslations('validation')
  const { validation } = useMessages()

  return useCallback(
    (message: string) => (isValidationKey(validation, message) ? translate(message) : message),
    [translate, validation]
  )
}
