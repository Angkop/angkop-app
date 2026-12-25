import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Heading } from '@/components/common/typography'
import { buttonVariants } from '@/components/ui/button'
import { DescriptionAccordion } from './components/description-accordion'
import { ListingActions } from './components/listing-actions'
import { ListingKeyFacts } from './components/listing-key-facts'
import { MentionedLanguagesList } from './components/mentioned-languages-list'
import { SkillsList } from './components/skills-list'
import { ViewTracker } from './components/view-tracker'
import { getListing } from './queries'

// A listing's own page, laid out like the match page: a header band with the title, then the
// posting beside a sticky sidebar of the decision facts and actions.
//
// The data-angkop-* attributes and the job-title / job-company / job-description / job-skill
// class names are a scraper contract shared with apps/extension/src/content/content.js's
// scrapeDemoPlatform() and the static demo page at apps/web/public/demo/job-listing.html. They
// must stay inside the [data-angkop-platform] root; keep all three in sync if this markup changes.
export async function ListingDetailPage({ jobId }: { jobId: string }) {
  const listing = await getListing(jobId)
  if (!listing) notFound()

  return (
    <article
      className="job-listing"
      data-angkop-platform="angkop"
      data-angkop-platform-job-id={listing.platformJobId}
    >
      <ViewTracker jobId={listing.id} />

      <header className="mb-10 border-b border-border pb-10">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/listings" aria-label="Back to jobs" className={buttonVariants({ variant: 'outline', size: 'icon-sm' })}>
            <ArrowLeft className="size-4" />
          </Link>
          <p className="text-sm text-muted-foreground">Posted via {listing.sourceName}</p>
        </div>
        <Heading as="h1" variant="hero" className="job-title mt-6">
          {listing.title}
        </Heading>
        <p className="mt-4 text-base break-words text-muted-foreground">
          <span className="job-company">{listing.company}</span>
          {listing.location ? ` · ${listing.location}` : ''}
        </p>
      </header>

      {/* The sidebar comes first in the markup so a phone shows the facts and Apply before the
          long read; from lg it moves to the right. */}
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <aside className="lg:order-2">
          <div className="space-y-8 lg:sticky lg:top-24">
            <ListingKeyFacts listing={listing}>
              <ListingActions jobId={listing.id} sourceUrl={listing.sourceUrl} sourceName={listing.sourceName} />
            </ListingKeyFacts>
            <SkillsList skills={listing.requiredSkills} />
            <MentionedLanguagesList languages={listing.mentionedLanguages} />
          </div>
        </aside>

        <section aria-labelledby="about-the-role-heading" className="min-w-0 lg:order-1">
          <Heading as="h2" id="about-the-role-heading" variant="title">
            About the role
          </Heading>
          {/* Full flattened text for the extension's scraper contract — the accordion below is
              what sighted users actually read. */}
          <p className="job-description sr-only">{listing.description}</p>
          <DescriptionAccordion descriptionSections={listing.descriptionSections} startCollapsed />
        </section>
      </div>
    </article>
  )
}
