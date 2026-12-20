'use client'

import { useState } from 'react'
import { Check, Loader2, Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export function ChipList({
  items,
  onAdd,
  onRemove,
  placeholder,
  // Defaults to "nothing in flight" so callers backed by synchronous local state (the
  // profile-fields editors) can skip this entirely. The "add" control doesn't need an
  // equivalent prop — commit() below already unmounts it synchronously on click, before
  // a second click could ever land, so there's no window to protect there.
  removingItem = null
}: {
  items: string[]
  onAdd: (value: string) => void
  onRemove: (value: string) => void
  placeholder: string
  removingItem?: string | null
}) {
  const translate = useTranslations('controls.chipList')
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')

  function commit() {
    const value = draft.trim()
    if (value && !items.includes(value)) onAdd(value)
    setDraft('')
    setAdding(false)
  }

  function cancel() {
    setDraft('')
    setAdding(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => {
        const isRemoving = removingItem === item
        return (
          <Badge key={item} variant="chip">
            {item}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={isRemoving ? translate('removing', { item }) : translate('removeItem', { item })}
                  disabled={isRemoving}
                  onClick={() => onRemove(item)}
                  className="touch-target relative flex size-4 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isRemoving ? <Loader2 className="size-3 animate-spin" /> : <X className="size-2.5" strokeWidth={3} />}
                </button>
              </TooltipTrigger>
              <TooltipContent>{translate('remove')}</TooltipContent>
            </Tooltip>
          </Badge>
        )
      })}
      {adding ? (
        <div className="inline-flex items-center gap-1">
          <Input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commit()
              if (event.key === 'Escape') cancel()
            }}
            placeholder={placeholder}
            className="h-7 w-32 text-xs"
          />
          <Button
            type="button"
            variant="default"
            size="icon-sm"
            aria-label={translate('confirm')}
            className="size-7"
            onClick={commit}
          >
            <Check className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={translate('cancel')}
            className="size-7"
            onClick={cancel}
          >
            <X className="size-3.5" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-foreground/30 hover:text-foreground"
        >
          <Plus className="size-3" />
          {translate('add')}
        </button>
      )}
    </div>
  )
}
