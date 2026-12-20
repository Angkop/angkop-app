import type { Formatter } from '@/lib/format'

const BYTES_PER_KB = 1024
const BYTES_PER_MB = 1024 * 1024

export function formatFileSize(formatter: Formatter, bytes: number): string {
  if (bytes < BYTES_PER_MB) {
    return formatter.number(Math.max(1, Math.round(bytes / BYTES_PER_KB)), {
      style: 'unit',
      unit: 'kilobyte'
    })
  }
  return formatter.number(bytes / BYTES_PER_MB, {
    style: 'unit',
    unit: 'megabyte',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })
}
