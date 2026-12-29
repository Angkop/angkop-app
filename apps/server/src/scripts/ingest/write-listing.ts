import type { EmbedRequest, EmbedResponse } from '@angkop/shared'
import type { Prisma, PrismaClient } from '@prisma/client'
import { detectExperienceLevel } from '../../lib/experience-detection'
import type { JobPlatform } from '../../lib/job-platforms'
import type { JobFacts } from '../../lib/preference-fit'
import { detectSkillsFromTaxonomy } from '../../lib/skill-detection'
import { joinSections } from './description-sections'
import { detectEmploymentType, detectWorkSetup, parseSalary } from './listing-facts'
import { detectLanguage } from './posting-language'
import type { NormalizedListing } from './types'

const MAX_REQUIRED_SKILLS = 8

type WriteDeps = {
  prisma: PrismaClient
  embed: (request: EmbedRequest) => Promise<EmbedResponse>
}

type ListingTarget = {
  platform: JobPlatform
  // Where the job is opened from Angkop.
  url: string
}

// Tops up a source's own (often sparse) tags with skills mentioned in the free-text
// description, instead of replacing them — the source's own tags are more reliable
// when present. `skillNames` is the live Skill taxonomy, not a hardcoded list.
function withSkillFallback(requiredSkills: string[], fullText: string, skillNames: string[]): string[] {
  if (requiredSkills.length >= MAX_REQUIRED_SKILLS) return requiredSkills
  const existingLower = new Set(requiredSkills.map((skill) => skill.toLowerCase()))
  const detected = detectSkillsFromTaxonomy(fullText, skillNames).filter(
    (skill) => !existingLower.has(skill.toLowerCase())
  )
  return [...requiredSkills, ...detected].slice(0, MAX_REQUIRED_SKILLS)
}

// The facts a listing is stored with. The source's own structured values win; the posting's wording
// only fills what the source left empty.
export function readJobFacts(listing: NormalizedListing): JobFacts {
  const fullText = joinSections(listing.descriptionSections)
  const parsedSalary =
    listing.salaryMin === null && listing.salaryMax === null ? parseSalary(fullText) : null
  return {
    location: listing.location,
    salaryMin: parsedSalary ? parsedSalary.min : listing.salaryMin,
    salaryMax: parsedSalary ? parsedSalary.max : listing.salaryMax,
    salaryCurrency: parsedSalary ? parsedSalary.currency : listing.salaryCurrency,
    salaryPeriod: parsedSalary ? parsedSalary.period : listing.salaryPeriod,
    workSetup: listing.workSetup ?? detectWorkSetup(listing.title, fullText),
    employmentType: listing.employmentType ?? detectEmploymentType(listing.title, fullText),
    experienceLevel: detectExperienceLevel(fullText, listing.title)
  }
}

// Embeds the listing first, then writes the job and its sections in one transaction, so a
// failed embedding or write never leaves a job without sections or a half-written one.
//
// Matched by id alone, so when the ingest finds a job a user had saved from an external site, that
// same row becomes a listed job and the user's saved job stays attached to it.
export async function writeListing(
  deps: WriteDeps,
  listing: NormalizedListing,
  skillNames: string[],
  target: ListingTarget
): Promise<void> {
  const { prisma, embed } = deps
  const fullText = joinSections(listing.descriptionSections)
  const [{ embedding }, detectedLanguage] = await Promise.all([
    embed({ text: `${listing.title}. ${listing.description}` }),
    detectLanguage(listing.description)
  ])

  const fields = {
    title: listing.title,
    company: listing.company,
    description: listing.description,
    detectedLanguage,
    requiredSkills: withSkillFallback(listing.requiredSkills, fullText, skillNames),
    platform: target.platform,
    url: target.url,
    sourceName: listing.sourceName,
    sourceUrl: listing.sourceUrl,
    ...readJobFacts(listing),
    embedding,
    deleted: false
  }

  // Each section is upserted by its position, so re-ingesting a listing updates existing
  // rows in place instead of duplicating them; trailing sections the source no longer has
  // are soft-deleted. Sent as one batch instead of one query per section, which also keeps
  // within Supabase's pooler connection cap.
  const operations: Prisma.PrismaPromise<unknown>[] = [
    prisma.job.upsert({
      where: { id: listing.id },
      update: fields,
      create: { id: listing.id, platformJobId: listing.id, ...fields }
    }),
    ...listing.descriptionSections.map((section, order) =>
      prisma.jobDescriptionSection.upsert({
        where: { jobId_order: { jobId: listing.id, order } },
        update: { heading: section.heading, items: section.items, deleted: false },
        create: { jobId: listing.id, order, heading: section.heading, items: section.items }
      })
    ),
    prisma.jobDescriptionSection.updateMany({
      where: { jobId: listing.id, order: { gte: listing.descriptionSections.length }, deleted: false },
      data: { deleted: true }
    })
  ]
  await prisma.$transaction(operations)
}
