import { redirect } from 'next/navigation'
import { API_URL } from '@/constants/api'
import type { ListingDetail } from './types'

// A job the user saved from an external site: it has no page on Angkop.
type ExternalListing = { externalUrl: string }

export async function getListing(jobId: string): Promise<ListingDetail | null> {
  const response = await fetch(`${API_URL}/api/jobs/${jobId}`, { cache: 'no-store' })
  // Only a missing listing is a 404. Any other failure throws to the error boundary rather
  // than telling the user a listing that exists is gone.
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Listing request failed (${response.status})`)
  const listing = (await response.json()) as ListingDetail | ExternalListing
  // Every dashboard link to a job lands here, so this one redirect covers them all.
  if ('externalUrl' in listing) redirect(listing.externalUrl)
  return listing
}
