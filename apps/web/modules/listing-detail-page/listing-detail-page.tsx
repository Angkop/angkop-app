import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { ApplyLink } from './components/apply-link'
import { ListingCard } from './components/listing-card'
import { ViewTracker } from './components/view-tracker'
import { getListing } from './queries'

export async function ListingDetailPage({ jobId }: { jobId: string }) {
  const [translate, listing] = await Promise.all([getTranslations('listings.detail'), getListing(jobId)])
  if (!listing) notFound()

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <ViewTracker jobId={listing.id} />

      <Link
        href="/listings"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        {translate('backToListings')}
      </Link>

      <ListingCard listing={listing} />

      <div className="mt-4 flex justify-end">
        <ApplyLink sourceUrl={listing.sourceUrl} sourceName={listing.sourceName} />
      </div>
    </div>
  )
}
