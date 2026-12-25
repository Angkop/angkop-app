'use client'

import Link from 'next/link'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { CAREER_LEVEL_LABELS, EMPLOYMENT_TYPE_LABELS, WORK_SETUP_LABELS } from '@angkop/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useSaveListing } from '@/hooks/use-save-listing'
import { formatRelativeDate } from '@/lib/relative-date'
import { formatSalaryRange } from '@/lib/salary'
import type { ListingSummary } from '../types'

const MAX_VISIBLE_SKILLS = 4

// One row of the listings list. The title's link is stretched over the whole row, so the row is
// the click target; the save button sits above that link so it stays its own control.
export function ListingRow({ listing, initiallySaved }: { listing: ListingSummary; initiallySaved: boolean }) {
  const visibleSkills = listing.requiredSkills.slice(0, MAX_VISIBLE_SKILLS)
  const hiddenSkillCount = listing.requiredSkills.length - visibleSkills.length
  const facts = [
    listing.workSetup ? WORK_SETUP_LABELS[listing.workSetup] : null,
    listing.employmentType ? EMPLOYMENT_TYPE_LABELS[listing.employmentType] : null,
    listing.experienceLevel ? CAREER_LEVEL_LABELS[listing.experienceLevel] : null
  ].filter((fact): fact is string => fact !== null)
  const salary = formatSalaryRange(listing, { compact: true })

  const { isSaved, isSaving, save } = useSaveListing(listing.id, initiallySaved)

  return (
    <li className="group relative flex gap-3 px-4 py-4 transition-colors hover:bg-muted/40 has-[h2_a:focus-visible]:outline-2 has-[h2_a:focus-visible]:-outline-offset-2 has-[h2_a:focus-visible]:outline-primary sm:gap-4 sm:px-5">
      <div className="min-w-0 flex-1 space-y-2">
        <div className="space-y-0.5">
          <h2 className="text-md font-semibold text-balance text-foreground">
            <Link
              href={`/listings/${listing.id}`}
              className="underline-offset-4 outline-none group-hover:underline after:absolute after:inset-0"
            >
              {listing.title}
            </Link>
          </h2>
          <p className="text-sm break-words text-muted-foreground">
            {listing.company}
            {listing.location ? ` · ${listing.location}` : ''}
          </p>
        </div>

        {facts.length > 0 || salary ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground">
            {facts.map((fact, index) => (
              <span key={fact} className="flex items-center gap-2">
                {index > 0 ? (
                  <span aria-hidden="true" className="text-muted-foreground">
                    ·
                  </span>
                ) : null}
                {fact}
              </span>
            ))}
            {salary ? (
              <span className="flex items-center gap-2">
                {facts.length > 0 ? (
                  <span aria-hidden="true" className="text-muted-foreground">
                    ·
                  </span>
                ) : null}
                <span className="font-medium tabular-nums">{salary}</span>
              </span>
            ) : null}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {visibleSkills.length > 0 ? (
            <ul aria-label="Required skills" className="flex min-w-0 flex-wrap gap-1.5">
              {visibleSkills.map((skill) => (
                <li key={skill} className="max-w-full">
                  <Badge className="max-w-full font-medium">
                    <span className="truncate">{skill}</span>
                  </Badge>
                </li>
              ))}
              {hiddenSkillCount > 0 ? (
                <li>
                  <Badge variant="outline" className="font-medium text-muted-foreground">
                    +{hiddenSkillCount}
                  </Badge>
                </li>
              ) : null}
            </ul>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Added{' '}
            <time dateTime={listing.createdAt} suppressHydrationWarning>
              {formatRelativeDate(listing.createdAt)}
            </time>{' '}
            · via {listing.sourceName}
          </p>
        </div>
      </div>

      <div className="relative z-10 shrink-0">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={isSaved ? `${listing.title} is saved to your applications` : `Save ${listing.title}`}
              disabled={isSaved}
              isLoading={isSaving}
              onClick={save}
            >
              {isSaved ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{isSaved ? 'Saved to your applications' : 'Save job'}</TooltipContent>
        </Tooltip>
      </div>
    </li>
  )
}
