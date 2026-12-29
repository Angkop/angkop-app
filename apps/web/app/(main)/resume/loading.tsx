import { PageHeader } from '@/components/page-header'
import { ResumeSkeleton } from '@/modules/resume-page/components/resume-skeleton'
import { RESUME_PAGE_DESCRIPTION } from '@/modules/resume-page/constants'

export default function Loading() {
  return (
    <div>
      <PageHeader title="Resume Builder" description={RESUME_PAGE_DESCRIPTION} />
      <ResumeSkeleton />
    </div>
  )
}
