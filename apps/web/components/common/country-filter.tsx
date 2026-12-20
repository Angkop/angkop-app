'use client'

import { FilterSelect } from '@/components/common/filter-select'
import { useCountryOptions } from '@/hooks/use-country-options'

export function CountryFilter({
  value,
  onValueChange,
  className
}: {
  value: string[]
  onValueChange: (value: string[]) => void
  className?: string
}) {
  const { options, isLoading } = useCountryOptions()

  return (
    <FilterSelect
      label='Country'
      options={options}
      value={value}
      onValueChange={onValueChange}
      isLoading={isLoading}
      searchPlaceholder='Search countries'
      emptyMessage={
        options.length === 0
          ? 'No countries are listed yet. Countries appear once jobs are ingested.'
          : 'No countries match this search. Try a different word.'
      }
      className={className}
    />
  )
}
