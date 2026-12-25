import { Sparkles } from 'lucide-react'
import type { SkillGapExplanation as SkillGapExplanationData } from '@angkop/shared'
import { Button } from '@/components/ui/button'

const SECTIONS = [
  { key: 'whyItMatters', label: 'Why it matters' },
  { key: 'headStart', label: 'Your head start' },
  { key: 'firstStep', label: 'Where to start' }
] as const

// The AI's plain-language take on one skill. Until the user asks, it's only a button, so viewing
// the report never costs a Gemini call.
export function SkillGapExplanation({
  skill,
  explanation,
  isGenerating,
  onExplain
}: {
  skill: string
  explanation: SkillGapExplanationData | undefined
  isGenerating: boolean
  onExplain: () => void
}) {
  if (!explanation) {
    return (
      <div className='flex flex-wrap items-center gap-3'>
        <Button
          type='button'
          variant='outline'
          size='sm'
          isLoading={isGenerating}
          onClick={onExplain}
          aria-label={`Explain ${skill} with AI`}
        >
          <Sparkles className='size-3.5' />
          Explain This Skill
        </Button>
        {isGenerating ? (
          <p className='text-xs text-muted-foreground' aria-live='polite'>
            Writing an explanation for {skill}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <section className='rounded-lg border border-primary/20 bg-primary/5 p-4' aria-label={`AI explanation for ${skill}`}>
      <p className='flex items-center gap-1.5 text-xs font-semibold text-primary'>
        <Sparkles className='size-3.5' />
        Explained by AI
      </p>
      <dl className='mt-3 grid gap-3 sm:grid-cols-3'>
        {SECTIONS.map((section) => (
          <div key={section.key} className='space-y-1'>
            <dt className='text-xs font-medium text-muted-foreground'>{section.label}</dt>
            <dd className='text-sm leading-relaxed text-foreground'>{explanation[section.key]}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
