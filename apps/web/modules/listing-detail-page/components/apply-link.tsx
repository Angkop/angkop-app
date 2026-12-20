'use client'

import { ExternalLink } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type ApplyLinkProps = {
  sourceUrl: string
  sourceName: string
  className?: string
}

export function ApplyLink({ sourceUrl, sourceName, className }: ApplyLinkProps) {
  const translate = useTranslations('listings.detail')

  return (
    <a
      href={sourceUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ size: 'sm' }), 'shrink-0', className)}
    >
      {translate('applyOn', { source: sourceName })}
      <ExternalLink className="size-3.5" />
    </a>
  )
}
