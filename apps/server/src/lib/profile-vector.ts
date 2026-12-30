import { EMBEDDING_DIMENSIONS } from '@angkop/shared'

type EmbeddedProfile = { skillsText: string; embedding: number[] }

// The vector a user's jobs are compared with. A user with no profile, or one who skipped onboarding
// without filling anything in, gets all zeros, which scores 0 against every job. The blank text has
// to be checked as well as the embedding: Sentence-BERT returns an ordinary non-zero vector for an
// empty string, and that is what a skipped onboarding stores.
export function profileVector(profile: EmbeddedProfile | null): Float64Array {
  if (!profile || profile.embedding.length === 0 || profile.skillsText.trim() === '') {
    return new Float64Array(EMBEDDING_DIMENSIONS)
  }
  return Float64Array.from(profile.embedding)
}
