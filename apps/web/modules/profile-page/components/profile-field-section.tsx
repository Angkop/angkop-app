import type { ReactNode } from 'react'
import { Heading } from '@/components/common/typography'

export function ProfileFieldSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-4 rounded-lg border border-border p-5">
      <Heading>{title}</Heading>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  )
}
