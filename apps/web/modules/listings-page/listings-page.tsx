import { Briefcase } from 'lucide-react'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/page-header'
import { SKILL_OPTION_COUNT } from '@/constants/skills'
import { ListingsBrowser } from './components/listings-browser'
import { getListings, getListingSkills, getListingSources } from './queries'

const PAGE_SIZE = 12

export async function ListingsPage({
  searchParams
}: {
  searchParams: { page?: string; q?: string; source?: string; skill?: string }
}) {
  const page = Number(searchParams.page) || 1
  const q = searchParams.q?.trim() || undefined
  const source = searchParams.source?.trim() || undefined
  const skill = searchParams.skill?.trim() || undefined

  const [listings, sources, skills] = await Promise.all([
    getListings({ page, pageSize: PAGE_SIZE, q, source, skill }),
    getListingSources(),
    // Only the default few; the Skill dropdown searches the server for the rest.
    getListingSkills({ limit: SKILL_OPTION_COUNT })
  ])

  return (
    <div>
      <PageHeader
        title="Angkop Listings"
        description="Real postings pulled from public job APIs, re-served here for the browser extension to read."
      />

      {listings.total === 0 && !q && !source && !skill ? (
        <EmptyState
          icon={Briefcase}
          title="No listings yet"
          description="New postings are added from public job APIs on a regular schedule. Check back soon to browse and save jobs."
        />
      ) : (
        <ListingsBrowser listings={listings} sources={sources} skills={skills} pageSize={PAGE_SIZE} />
      )}
    </div>
  )
}
