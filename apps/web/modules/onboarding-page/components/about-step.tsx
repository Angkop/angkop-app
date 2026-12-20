import { useState } from 'react'
import dynamic from 'next/dynamic'
import { Upload } from 'lucide-react'
import type { ParsedResumeProfile } from '@angkop/shared'
import { useTranslations } from 'next-intl'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { AboutFields } from '@/components/profile-fields/about-fields'
import { getInitials } from '@/lib/utils'
import { StepSection } from './step-section'

// Only needed once the user actually opens this dialog during onboarding, not on every
// onboarding page load.
const ResumeImportDialog = dynamic(
  () => import('@/components/resume-import-dialog').then((mod) => mod.ResumeImportDialog),
  { ssr: false }
)

export function AboutStep({
  email,
  name,
  onImportParsedResume
}: {
  email: string
  name: string | null
  onImportParsedResume: (parsed: ParsedResumeProfile, fileName: string) => void
}) {
  const translate = useTranslations('onboarding.about')
  const [isResumeDialogOpen, setIsResumeDialogOpen] = useState(false)

  return (
    <StepSection title={translate('title')} description={translate('description')}>
      <Card className="flex items-center gap-3 bg-muted/40 p-3">
        <Avatar className="size-10">
          <AvatarFallback className="bg-primary/10 text-sm font-medium text-primary">
            {email ? getInitials(name, email) : ''}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{name ?? email}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </div>
      </Card>

      <div className="space-y-1.5">
        <Button
          type="button"
          variant="outline"
          onClick={() => setIsResumeDialogOpen(true)}
          className="w-full gap-1.5"
        >
          <Upload className="size-3.5" />
          {translate('importResume')}
        </Button>
        <p className="text-xs text-muted-foreground">
          {translate('importHint')}
        </p>
      </div>

      <ResumeImportDialog
        open={isResumeDialogOpen}
        onOpenChange={setIsResumeDialogOpen}
        onImport={onImportParsedResume}
      />

      <AboutFields />
    </StepSection>
  )
}
