'use client'

import { useTranslations } from 'next-intl'
import { Button, type ButtonProps } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader
} from '@/components/ui/dialog'

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  confirmingLabel,
  cancelLabel,
  confirmVariant = 'destructive',
  isConfirming = false,
  onConfirm
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  // Shown on the confirm button while isConfirming is true — defaults to confirmLabel + "…"
  confirmingLabel?: string
  cancelLabel?: string
  confirmVariant?: ButtonProps['variant']
  // When the caller's onConfirm kicks off a mutation, pass its `loading` flag here so the
  // button can't be double-clicked into firing the same request twice.
  isConfirming?: boolean
  onConfirm: () => void
}) {
  const translate = useTranslations('common')
  const resolvedConfirmLabel = confirmLabel ?? translate('confirm')

  return (
    <Dialog open={open} onOpenChange={(next) => !isConfirming && onOpenChange(next)}>
      <DialogContent size="xs">
        <DialogHeader title={title} description={description} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isConfirming}>
            {cancelLabel ?? translate('cancel')}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} disabled={isConfirming}>
            {isConfirming ? (confirmingLabel ?? `${resolvedConfirmLabel}…`) : resolvedConfirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
