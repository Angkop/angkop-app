import { z } from 'zod'
import type { ApplicationDraftContent } from '@angkop/shared'

export type DraftFormValues = ApplicationDraftContent

export const draftFormSchema: z.ZodType<DraftFormValues, DraftFormValues> = z.object({
  coverLetter: z.string().trim().min(1, 'Add your cover letter')
})
