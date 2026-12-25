import { Badge } from '@/components/ui/badge'
import { Heading } from '@/components/common/typography'

export function MentionedLanguagesList({ languages }: { languages: string[] }) {
  return (
    <section aria-labelledby="listing-languages-heading">
      <Heading as="h2" id="listing-languages-heading" variant="section" className="mb-3">
        Languages mentioned
      </Heading>
      {languages.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {languages.map((language) => (
            <li key={language}>
              <Badge variant="outline" className="font-medium">
                {language}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No languages are mentioned in this posting.</p>
      )}
    </section>
  )
}
