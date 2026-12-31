import { useMutation, useQuery } from '@apollo/client/react'
import { toast } from 'sonner'
import { useAiUsageToast } from '@/hooks/use-ai-usage-toast'
import { EXPLAIN_SKILL_GAP_MUTATION, SKILL_GAP_EXPLANATIONS_QUERY } from '../queries'
import type { ExplainSkillGapMutationResult, SkillGapExplanationsQueryResult } from '../types'

// The AI explanation for one skill. Loading the page only reads one already saved; Gemini runs only
// from explain(), when the user presses the button.
export function useSkillGapExplanation(skill: string) {
  const showAiUsage = useAiUsageToast()
  const variables = { skills: [skill] }
  const { data } = useQuery<SkillGapExplanationsQueryResult>(SKILL_GAP_EXPLANATIONS_QUERY, { variables })
  const [explainSkillGap, { loading: isExplaining }] =
    useMutation<ExplainSkillGapMutationResult>(EXPLAIN_SKILL_GAP_MUTATION)

  async function explain() {
    try {
      await explainSkillGap({
        variables: { skill },
        // Saved under the query above, so the page shows it right away.
        update: (cache, { data: result }) => {
          if (!result) return
          cache.writeQuery<SkillGapExplanationsQueryResult>({
            query: SKILL_GAP_EXPLANATIONS_QUERY,
            variables,
            data: { skillGapExplanations: [result.explainSkillGap] }
          })
        }
      })
      void showAiUsage()
    } catch (caught) {
      toast.error(`Could not explain ${skill}`, {
        description: caught instanceof Error ? caught.message : undefined
      })
    }
  }

  return { explanation: data?.skillGapExplanations[0], isExplaining, explain }
}
