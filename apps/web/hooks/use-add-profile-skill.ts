import { useState } from 'react'
import { useApolloClient, useMutation } from '@apollo/client/react'
import { toast } from 'sonner'
import { buildCompleteOnboardingInput, profileFormValuesFromProfile } from '@/lib/profile-form'
import {
  COMPLETE_ONBOARDING_MUTATION,
  ME_QUERY,
  evictProfileDerivedFields,
  type MeQueryResult
} from '@/hooks/use-profile-editor'

// Adds one skill to the saved profile from outside the profile editor (the skill gap report's
// "I already know this"). There is no single-skill mutation: like the editor, it saves the whole
// profile through completeOnboarding, which re-embeds it and clears the cached scores and gaps.
// The profile is read fresh from the network so the save can't overwrite a newer edit.
export function useAddProfileSkill() {
  const apolloClient = useApolloClient()
  const [completeOnboarding] = useMutation(COMPLETE_ONBOARDING_MUTATION)
  const [pendingSkill, setPendingSkill] = useState<string | null>(null)

  async function addSkill(name: string): Promise<boolean> {
    setPendingSkill(name)
    try {
      const { data } = await apolloClient.query<MeQueryResult>({ query: ME_QUERY, fetchPolicy: 'network-only' })
      const profile = data?.me.profile
      if (!profile) {
        toast.error(`Could not add ${name}`, { description: 'Finish setting up your profile first.' })
        return false
      }

      const values = profileFormValuesFromProfile(profile)
      const alreadyListed = values.skills.some((skill) => skill.name.toLowerCase() === name.toLowerCase())
      if (!alreadyListed) {
        await completeOnboarding({
          variables: { input: buildCompleteOnboardingInput({ ...values, skills: [...values.skills, { name }] }) }
        })
      }

      evictProfileDerivedFields(apolloClient.cache)
      toast.success(`${name} added to your profile`)
      return true
    } catch (caught) {
      toast.error(`Could not add ${name}`, {
        description: caught instanceof Error ? caught.message : undefined
      })
      return false
    } finally {
      setPendingSkill(null)
    }
  }

  return { addSkill, pendingSkill }
}
