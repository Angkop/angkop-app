// The `country` URL param holds the selected country codes joined by commas: `?country=PH,US`.
export function parseCountryParam(value: string | null | undefined): string[] {
  const codes: string[] = []
  for (const part of value?.split(',') ?? []) {
    const code = part.trim()
    if (code && !codes.includes(code)) codes.push(code)
  }
  return codes
}

export function toCountryParam(codes: string[]): string | undefined {
  return codes.length > 0 ? codes.join(',') : undefined
}
