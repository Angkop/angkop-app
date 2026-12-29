'use client'

import { ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { buttonVariants } from '@/components/ui/button'
import { useMarkApplied } from '@/hooks/use-mark-applied'
import { getStoredToken } from '@/lib/auth'
import { cn } from '@/lib/utils'

const APPLIED_PROMPT_DURATION_MS = 60_000

type ApplyLinkProps = {
  jobId: string
  sourceUrl: string
  sourceName: string
  className?: string
}

export function ApplyLink({ jobId, sourceUrl, sourceName, className }: ApplyLinkProps) {
  const markApplied = useMarkApplied(jobId)

  // Opening the employer's site isn't proof of applying, so the user says so when they come back.
  function askIfApplied() {
    if (!getStoredToken()) return
    toast('Did you apply for this job?', {
      id: `applied-${jobId}`,
      description: 'Marking it keeps your applications up to date and improves your matches.',
      duration: APPLIED_PROMPT_DURATION_MS,
      action: { label: 'Mark as Applied', onClick: () => void markApplied() }
    })
  }

  return (
    <a
      href={sourceUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={askIfApplied}
      className={cn(buttonVariants({ size: 'sm' }), 'shrink-0', className)}
    >
      Apply on {sourceName}
      <ExternalLink className="size-3.5" />
    </a>
  )
}
