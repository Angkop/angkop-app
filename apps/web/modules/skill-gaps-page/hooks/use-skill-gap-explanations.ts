import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { toast } from 'sonner'
import type { SkillGapExplanation } from '@angkop/shared'
import { useAiUsageToast } from '@/hooks/use-ai-usage-toast'
import { EXPLAIN_SKILL_GAP_MUTATION, SKILL_GAP_EXPLANATIONS_QUERY } from '../queries'
import type { ExplainSkillGapMutationResult, SkillGapExplanationsQueryResult } from '../types'

// The AI explanations for the skills on screen. Loading the page only reads ones already saved;
// Gemini runs only from explain(), when the user presses the button on a card.
export function useSkillGapExplanations(skills: string[]) {
  const showAiUsage = useAiUsageToast()
  const variables = { skills }
  const { data } = useQuery<SkillGapExplanationsQueryResult>(SKILL_GAP_EXPLANATIONS_QUERY, {
    variables,
    skip: skills.length === 0
  })
  const [explainSkillGap] = useMutation<ExplainSkillGapMutationResult>(EXPLAIN_SKILL_GAP_MUTATION)
  const [pendingSkills, setPendingSkills] = useState<Set<string>>(() => new Set())

  const bySkill = useMemo(() => {
    const map = new Map<string, SkillGapExplanation>()
    for (const explanation of data?.skillGapExplanations ?? []) map.set(explanation.skill, explanation)
    return map
  }, [data])

  async function explain(skill: string) {
    setPendingSkills((current) => new Set(current).add(skill))
    try {
      await explainSkillGap({
        variables: { skill },
        // Adds the new explanation to the list for this page, so the card shows it right away.
        update: (cache, { data: result }) => {
          if (!result) return
          const existing = cache.readQuery<SkillGapExplanationsQueryResult>({
            query: SKILL_GAP_EXPLANATIONS_QUERY,
            variables
          })
          const others = (existing?.skillGapExplanations ?? []).filter((item) => item.skill !== skill)
          cache.writeQuery<SkillGapExplanationsQueryResult>({
            query: SKILL_GAP_EXPLANATIONS_QUERY,
            variables,
            data: { skillGapExplanations: [...others, result.explainSkillGap] }
          })
        }
      })
      void showAiUsage()
    } catch (caught) {
      toast.error(`Could not explain ${skill}`, {
        description: caught instanceof Error ? caught.message : undefined
      })
    } finally {
      setPendingSkills((current) => {
        const next = new Set(current)
        next.delete(skill)
        return next
      })
    }
  }

  return { bySkill, pendingSkills, explain }
}
