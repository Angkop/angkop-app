// Narrowing helpers for reading untyped JSON from the ATS sources.

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// A trimmed, non-empty string, or null for anything else.
export function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

// The non-empty parts joined with ", " ("Taguig, Metro Manila, Philippines"), or null if none.
export function joinParts(parts: unknown[]): string | null {
  const present = parts.map(stringOrNull).filter((part): part is string => part !== null)
  return present.length > 0 ? present.join(', ') : null
}
