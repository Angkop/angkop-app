// Illustrative only — the two jobs the beaver tries on. The same person scores very
// differently for each, and the gap names the skill that would close it. The bar widths are
// spelled out so Tailwind keeps them.
export const JOBS = [
  { key: 'digitalMarketer', score: 0.78, bar: 'w-[78%]', fill: 'bg-match-strong' },
  { key: 'siteForeman', score: 0.31, bar: 'w-[31%]', fill: 'bg-match-weak' }
] as const

// Illustrative only — what the beaver can already do. The popup in the middle sets these
// against both jobs and shows which one they sit closer to.
export const SKILLS = ['canva', 'copywriting', 'socialMedia', 'teamwork'] as const
