import { z } from 'zod'
import type { ApplicationDraftContent } from '@angkop/shared'

// The draft form's values: the three AI-written pieces plus where to send them. The recipient may
// stay empty while editing and saving; sending checks for it separately.
export type DraftFormValues = ApplicationDraftContent & {
  recipient: string
}

const EMAIL_PATTERN = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/
const MAX_SUBJECT_LENGTH = 200

export const draftFormSchema: z.ZodType<DraftFormValues, DraftFormValues> = z.object({
  recipient: z
    .string()
    .trim()
    .refine((value) => value === '' || EMAIL_PATTERN.test(value), 'Enter one email address, like hr@company.com'),
  subject: z
    .string()
    .trim()
    .min(1, 'Add a subject line')
    .max(MAX_SUBJECT_LENGTH, `Keep the subject under ${MAX_SUBJECT_LENGTH} characters`),
  emailBody: z.string().trim().min(1, 'Add an email message'),
  coverLetter: z.string().trim()
})

// Gemini marks facts it could not know as [like this]. Counted so the send confirmation can say so.
export function countPlaceholders(values: ApplicationDraftContent): number {
  const text = `${values.subject}\n${values.emailBody}\n${values.coverLetter}`
  return text.match(/\[[^\]\n]{2,80}\]/g)?.length ?? 0
}
