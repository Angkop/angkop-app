import { Badge } from '@/components/ui/badge'
import { Heading } from '@/components/common/typography'

export function SkillsList({ skills }: { skills: string[] }) {
  return (
    <div className="mt-6 border-t border-border pt-4">
      <Heading variant="subsection" className="mb-2">
        Skills
      </Heading>
      {skills.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <Badge key={skill} className="job-skill">
              {skill}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No skills identified for this listing.</p>
      )}
    </div>
  )
}
