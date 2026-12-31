'use client'

import { APPLICATION_STATUS_LABELS, type ApplicationStatus, type SavedJob } from '@angkop/shared'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/dialog'

// The Outcome column holds two opposite results, so a card dropped there asks which one it is.
export function OutcomeDialog({
  savedJob,
  onChoose,
  onCancel
}: {
  savedJob: SavedJob | null
  onChoose: (status: ApplicationStatus) => void
  onCancel: () => void
}) {
  return (
    <Dialog open={Boolean(savedJob)} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent size='sm'>
        <DialogHeader
          title='How did it go?'
          description={savedJob ? `Choose the outcome of "${savedJob.job.title}" at ${savedJob.job.company}.` : ''}
        />
        <DialogFooter className='max-sm:flex-col max-sm:items-stretch'>
          <Button variant='outline' onClick={() => onChoose('UNSUCCESSFUL')}>
            Mark {APPLICATION_STATUS_LABELS.UNSUCCESSFUL}
          </Button>
          <Button onClick={() => onChoose('SUCCESSFUL')}>Mark {APPLICATION_STATUS_LABELS.SUCCESSFUL}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
