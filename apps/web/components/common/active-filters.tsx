'use client'

import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export type ActiveFilter = {
  // Unique within the row, e.g. "skill" or "search".
  key: string
  // What the chip says, e.g. "Skill: React".
  label: string
  onRemove: () => void
}

// The filters applied to a list, each removable on its own, plus one button that clears them all.
// Renders nothing while no filter is applied.
export function ActiveFilters({ filters, onClearAll }: { filters: ActiveFilter[]; onClearAll: () => void }) {
  const translate = useTranslations('controls')
  if (filters.length === 0) return null

  return (
    <div role='group' aria-label={translate('activeFilters')} className='flex flex-wrap items-center gap-2'>
      {filters.map((filter) => (
        <Badge key={filter.key} variant='chip'>
          <span className='max-w-48 truncate'>{filter.label}</span>
          <button
            type='button'
            aria-label={translate('removeFilter', { label: filter.label })}
            onClick={filter.onRemove}
            className='touch-target relative flex size-4 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring'
          >
            <X className='size-2.5' strokeWidth={3} />
          </button>
        </Badge>
      ))}
      {filters.length > 1 ? (
        <Button type='button' variant='ghost' size='sm' onClick={onClearAll}>
          {translate('clearFilters')}
        </Button>
      ) : null}
    </div>
  )
}
