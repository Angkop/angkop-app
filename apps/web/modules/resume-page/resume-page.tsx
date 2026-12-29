'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { FileText } from 'lucide-react'
import { EmptyState } from '@/components/common/empty-state'
import { ErrorMessage } from '@/components/error-message'
import { PageHeader } from '@/components/page-header'
import { ME_QUERY, type MeQueryResult } from '@/hooks/use-profile-editor'
import { ResumeContentPicker } from './components/resume-content-picker'
import { ResumeDownloadMenu } from './components/resume-download-menu'
import { ResumeFormatPicker } from './components/resume-format-picker'
import { ResumeLayout } from './components/resume-layout'
import { ResumePreview } from './components/resume-preview'
import { ResumePreviewSkeleton, ResumeSkeleton } from './components/resume-skeleton'
import { DEFAULT_RESUME_FORMAT, RESUME_PAGE_DESCRIPTION } from './constants'
import { useResumePdf } from './hooks/use-resume-pdf'
import { buildResumeContent, missingResumeDetails } from './lib/resume-content'
import { applyResumeSelection, hasResumeSections, resumeOptionGroups } from './lib/resume-selection'

export function ResumePage() {
  const [format, setFormat] = useState(DEFAULT_RESUME_FORMAT)
  // Ids the user unticked. Kept apart from the profile, which leaving something out never changes.
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(() => new Set())
  // The signed-in user's own profile, scoped by the server. Shared with the profile sheet's
  // cache, so saving an edit there redraws the resume here.
  const { data, error, refetch } = useQuery<MeQueryResult>(ME_QUERY, { fetchPolicy: 'cache-and-network' })

  const content = useMemo(() => (data ? buildResumeContent(data.me) : null), [data])
  const missing = useMemo(() => (content ? missingResumeDetails(content) : []), [content])
  const isReady = content !== null && missing.length === 0
  const optionGroups = useMemo(() => (content ? resumeOptionGroups(content) : []), [content])
  const selected = useMemo(() => (content ? applyResumeSelection(content, excluded) : null), [content, excluded])
  const hasSelection = selected !== null && hasResumeSections(selected)
  const resume = useResumePdf(isReady && hasSelection ? selected : null, format)

  function handleToggle(ids: string[], isIncluded: boolean) {
    setExcluded((previous) => {
      const next = new Set(previous)
      for (const id of ids) {
        if (isIncluded) next.delete(id)
        else next.add(id)
      }
      return next
    })
  }

  return (
    <div>
      <PageHeader
        title="Resume Builder"
        description={RESUME_PAGE_DESCRIPTION}
        actions={
          isReady && selected ? (
            <ResumeDownloadMenu
              content={selected}
              format={format}
              pdf={resume.isStale || resume.error ? null : resume.blob}
              isDisabled={!hasSelection}
            />
          ) : null
        }
      />

      {!content ? (
        error ? (
          <ErrorMessage onRetry={refetch} retryLabel="Reload Profile">
            Could not load your profile: {error.message}
          </ErrorMessage>
        ) : (
          <ResumeSkeleton />
        )
      ) : missing.length > 0 ? (
        <EmptyState
          icon={FileText}
          title="Add a little more to your profile first"
          description={`A resume needs ${missing.join(', and ')}. Open your profile from the Account button, select Edit Profile, and your resume appears here once you save.`}
        />
      ) : (
        <ResumeLayout
          controls={
            <>
              <ResumeFormatPicker value={format} onChange={setFormat} />
              <div className="mt-5">
                <ResumeContentPicker
                  groups={optionGroups}
                  excluded={excluded}
                  onToggle={handleToggle}
                  onReset={() => setExcluded(new Set())}
                />
              </div>
              {content.hasOmittedCharacters ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Emoji and non-Latin letters in your profile can&apos;t be printed, so they are left out or simplified.
                  Check the preview before you download.
                </p>
              ) : null}
            </>
          }
          preview={
            !hasSelection ? (
              <EmptyState
                icon={FileText}
                title="Nothing to show yet"
                description="Every section is left out. Tick at least one under What to include to see your resume."
              />
            ) : resume.error ? (
              <ErrorMessage onRetry={resume.retry} retryLabel="Rebuild Resume">
                Could not build your resume: {resume.error.message}
              </ErrorMessage>
            ) : resume.blob ? (
              <ResumePreview blob={resume.blob} isStale={resume.isStale} />
            ) : (
              <ResumePreviewSkeleton />
            )
          }
        />
      )}
    </div>
  )
}
