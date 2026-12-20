import { isApiErrorCode, type ApiErrorCode } from '@angkop/shared'
import { CombinedGraphQLErrors, ServerError, ServerParseError } from '@apollo/client'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: ApiErrorCode | undefined
  ) {
    super(message)
  }
}

export function getApiErrorCode(error: Error): ApiErrorCode | undefined {
  if (error instanceof ApiError) return error.code
  if (!CombinedGraphQLErrors.is(error)) return undefined
  for (const { extensions } of error.errors) {
    const code = extensions?.code
    if (typeof code === 'string' && isApiErrorCode(code)) return code
  }
  return undefined
}

export function isNetworkError(error: Error) {
  return (
    ServerError.is(error) ||
    ServerParseError.is(error) ||
    (error instanceof TypeError && !CombinedGraphQLErrors.is(error))
  )
}
