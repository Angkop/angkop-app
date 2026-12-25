import { Badge } from '@/components/ui/badge'
import { Heading } from '@/components/common/typography'

// `job-skill` is part of the extension's scraper contract (see listing-detail-page.tsx).
export function SkillsList({ skills }: { skills: string[] }) {
  return (
    <section aria-labelledby="listing-skills-heading">
      <Heading as="h2" id="listing-skills-heading" variant="section" className="mb-3">
        Skills this job asks for
      </Heading>
      {skills.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <li key={skill} className="max-w-full">
              <Badge className="job-skill max-w-full font-medium">
                <span className="truncate">{skill}</span>
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No skills were identified in this posting.</p>
      )}
    </section>
  )
}
