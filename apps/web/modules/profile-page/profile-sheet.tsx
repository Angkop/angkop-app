'use client'

import { useState } from 'react'
import { LogOut, X } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ErrorMessage } from '@/components/error-message'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { useProfileEditor } from '@/hooks/use-profile-editor'
import { ProfilePage } from './profile-page'
import { useErrorDescription } from '@/hooks/use-error-description'

// What an open discard prompt will do once confirmed: leave the sheet, or just leave edit mode.
type DiscardTarget = 'close' | 'edit'

export function ProfileSheet({
  open,
  onOpenChange,
  isSigningOut,
  onSignOut
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  isSigningOut: boolean
  onSignOut: () => void
}) {
  const translate = useTranslations('profile.sheet')
  const describeError = useErrorDescription()
  const editor = useProfileEditor()
  const [isEditing, setIsEditing] = useState(false)
  const [discardTarget, setDiscardTarget] = useState<DiscardTarget | null>(null)
  const isDirty = editor.form.formState.isDirty

  function handleOpenChange(next: boolean) {
    if (next) {
      onOpenChange(true)
      return
    }
    // A save in flight owns the form until it settles.
    if (editor.isSaving) return
    if (isEditing && isDirty) {
      setDiscardTarget('close')
      return
    }
    setIsEditing(false)
    onOpenChange(false)
  }

  function handleCancelEdit() {
    if (isDirty) {
      setDiscardTarget('edit')
      return
    }
    setIsEditing(false)
  }

  function handleDiscard() {
    // Back to the last saved values, so reopening Edit doesn't show abandoned changes.
    editor.form.reset()
    setIsEditing(false)
    setDiscardTarget(null)
    if (discardTarget === 'close') onOpenChange(false)
  }

  async function handleSave() {
    // editor.save() toasts and shows the inline error when it fails — stay in edit mode
    // instead of closing out of an edit that didn't actually save.
    if (!(await editor.save())) return
    toast.success(translate('saved'), { description: translate('savedDescription') })
    setIsEditing(false)
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent showCloseButton={false}>
        <SheetHeader>
          <div className="min-w-0 flex-1">
            <SheetTitle>{translate('title')}</SheetTitle>
            <SheetDescription className="sr-only">{translate('description')}</SheetDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onSignOut}
            disabled={isSigningOut}
            aria-label={isSigningOut ? translate('signingOut') : translate('signOut')}
            className="gap-1.5"
          >
            <LogOut className="size-3.5" />
            <span className="hidden sm:inline">{isSigningOut ? translate('signingOutProgress') : translate('signOut')}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={translate('close')}
            onClick={() => handleOpenChange(false)}
            className="text-muted-foreground"
          >
            <X className="size-4" />
          </Button>
        </SheetHeader>

        <SheetBody>
          <ProfilePage editor={editor} isEditing={isEditing} onEditStart={() => setIsEditing(true)} />
        </SheetBody>

        {isEditing ? (
          <SheetFooter>
            {editor.saveError ? (
              <div className="mb-3">
                <ErrorMessage>
                  {translate('saveFailed')} {describeError(editor.saveError)}
                </ErrorMessage>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" onClick={handleSave} disabled={editor.isSaving}>
                {editor.isSaving ? translate('saving') : translate('saveProfile')}
              </Button>
              <Button type="button" variant="outline" onClick={handleCancelEdit} disabled={editor.isSaving}>
                {translate('cancel')}
              </Button>
            </div>
          </SheetFooter>
        ) : null}

        <ConfirmDialog
          open={discardTarget !== null}
          onOpenChange={(next) => {
            if (!next) setDiscardTarget(null)
          }}
          title={translate('discardTitle')}
          description={translate('discardDescription')}
          confirmLabel={translate('discardConfirm')}
          cancelLabel={translate('keepEditing')}
          onConfirm={handleDiscard}
        />
      </SheetContent>
    </Sheet>
  )
}
