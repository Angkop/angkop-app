import { Languages } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Heading } from '@/components/common/typography'

export function MentionedLanguagesList({ languages }: { languages: string[] }) {
  return (
    <div className="mt-4 border-t border-border pt-4">
      <Heading variant="subsection" className="mb-2 flex items-center gap-1.5">
        <Languages className="size-3.5" />
        Languages mentioned
      </Heading>
      {languages.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {languages.map((language) => (
            <Badge key={language} variant="outline">
              {language}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No languages mentioned in this posting.</p>
      )}
    </div>
  )
}
