import { PageHeader } from '@/components/page-header'
import { SKILL_OPTION_COUNT } from '@/constants/skills'
import { ListingsBrowser } from './components/listings-browser'
import { LISTINGS_DESCRIPTION, LISTINGS_PAGE_SIZE, LISTINGS_TITLE } from './constants'
import { getListings, getListingSkills, getListingSources } from './queries'
import { isWorkSetup } from './utils'

export async function ListingsPage({
  searchParams
}: {
  searchParams: { page?: string; q?: string; source?: string; skill?: string; workSetup?: string }
}) {
  const page = Number(searchParams.page) || 1
  const q = searchParams.q?.trim() || undefined
  const source = searchParams.source?.trim() || undefined
  const skill = searchParams.skill?.trim() || undefined
  const workSetup = isWorkSetup(searchParams.workSetup) ? searchParams.workSetup : undefined

  const [listings, sources, skills] = await Promise.all([
    getListings({ page, pageSize: LISTINGS_PAGE_SIZE, q, source, skill, workSetup }),
    getListingSources(),
    // Only the default few; the Skill dropdown searches the server for the rest.
    getListingSkills({ limit: SKILL_OPTION_COUNT })
  ])

  return (
    <div>
      <PageHeader title={LISTINGS_TITLE} description={LISTINGS_DESCRIPTION} />

      {listings.total === 0 && !q && !source && !skill && !workSetup ? (
        <p className="text-sm text-muted-foreground">
          No listings are available yet. New postings are added regularly, so check back soon.
        </p>
      ) : (
        <ListingsBrowser listings={listings} sources={sources} skills={skills} pageSize={LISTINGS_PAGE_SIZE} />
      )}
    </div>
  )
}
