import { formatWholeCurrency, type Formatter } from '@/lib/format'

const PROFILE_SALARY_CURRENCY = 'PHP'

export function formatPesoAmount(formatter: Formatter, value: number) {
  return formatWholeCurrency(formatter, value, PROFILE_SALARY_CURRENCY)
}
