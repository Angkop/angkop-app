'use client'

import { Sparkles } from 'lucide-react'
import { BrandLoader } from '@/components/brand-loader'
import { ErrorMessage } from '@/components/error-message'
import { StepProgress } from '@/components/step-progress'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { useMatchExplanation } from '@/hooks/use-match-explanation'
import { MATCH_EXPLANATION_LOADING_STEPS } from '@/lib/job-match-insight'

// The AI explanation of a match, written only when the user asks for it.
export function MatchExplanationPanel({
  state,
  currentScore
}: {
  state: ReturnType<typeof useMatchExplanation>
  currentScore?: number
}) {
  const { explanation, isLoading, loadError, reload, isGenerating, generate } = state

  if (isLoading) return <Skeleton className="h-20 w-full rounded-lg" />

  if (loadError) {
    return (
      <ErrorMessage onRetry={reload} retryLabel="Reload Explanation">
        Could not load this explanation: {loadError.message}
      </ErrorMessage>
    )
  }

  if (isGenerating) {
    return (
      <div className="rounded-lg border border-border p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-foreground">Explaining this match</p>
          <BrandLoader size="sm" />
        </div>
        <div className="mt-5 border-t border-border pt-4">
          <StepProgress steps={MATCH_EXPLANATION_LOADING_STEPS} />
        </div>
      </div>
    )
  }

  if (!explanation) {
    return (
      <Button type="button" variant="outline" onClick={generate}>
        <Sparkles className="size-4" />
        Explain Match
      </Button>
    )
  }

  const writtenFor = Math.round(explanation.hybridScore * 100)
  const isOutdated = currentScore !== undefined && Math.round(currentScore * 100) !== writtenFor

  return (
    <div className="space-y-3">
      <p className="rounded-lg border border-border p-4 text-sm leading-relaxed text-foreground">
        {explanation.explanation}
      </p>
      {isOutdated ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-muted-foreground">Written when your match was {writtenFor}%.</p>
          <Button type="button" variant="outline" size="sm" onClick={generate}>
            Update Explanation
          </Button>
        </div>
      ) : null}
    </div>
  )
}
