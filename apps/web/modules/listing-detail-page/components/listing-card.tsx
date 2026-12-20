import { Badge } from '@/components/ui/badge'
import type { ListingDetail } from '../types'
import { DescriptionAccordion } from './description-accordion'
import { ListingFacts } from './listing-facts'
import { MentionedLanguagesList } from './mentioned-languages-list'
import { SkillsList } from './skills-list'

// The class names and data-angkop-* attributes below are a scraper contract shared with
// apps/extension/src/content/content.js's scrapeDemoPlatform() and the static demo page at
// apps/web/public/demo/job-listing.html — keep all three in sync if this markup changes.
export function ListingCard({ listing }: { listing: ListingDetail }) {
  return (
    <div
      className="job-listing rounded-lg border border-border bg-card p-4 shadow-sm sm:p-6"
      data-angkop-platform="angkop"
      data-angkop-platform-job-id={listing.platformJobId}
    >
      {/* On phones the source badge sits above the title, so the title gets the full width. */}
      <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <h1 className="job-title text-2xl font-semibold break-words">{listing.title}</h1>
          <p className="job-company mt-1 text-sm text-muted-foreground">{listing.company}</p>
        </div>
        <Badge variant="outline" className="shrink-0">
          {listing.sourceName}
        </Badge>
      </div>

      <ListingFacts listing={listing} />

      {/* Full flattened text for the extension's scraper contract — the Accordion below is
          what sighted users actually read. */}
      <p className="job-description sr-only">{listing.description}</p>

      <DescriptionAccordion descriptionSections={listing.descriptionSections} />

      <SkillsList skills={listing.requiredSkills} />

      <MentionedLanguagesList languages={listing.mentionedLanguages} />
    </div>
  )
}
