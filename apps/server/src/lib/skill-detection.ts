// Best-effort only: used as a fallback when a source listing's own `tags` array is sparse
// or empty, by matching the free-text description against skill names in the Skill table:
// skills job seekers entered on their profiles, plus the ESCO skill vocabulary synced by
// `pnpm ingest:skills` (see schema.prisma `model Skill`), not a hardcoded list. Never replaces
// source tags — only tops them up (see ingest-jobs-service.ts).
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// A name made only of letters/digits and single spaces can be found by looking up the text's
// word sequences, which stays fast with ~14,000 ESCO names. Anything else ("node.js", "c++",
// "ci/cd") keeps the original per-name regex.
const PLAIN_NAME = /^[a-z0-9]+(?: [a-z0-9]+)*$/
const WORD = /[a-z0-9]+/g
// Longer names are left to the regex path, so one listing never builds very long word runs.
const MAX_PLAIN_WORDS = 6

// Builds the lookup once per run. The returned function finds every name that appears in the
// text as whole words (case-insensitive), in the order the names were given. For word-only names
// this matches what `\bname\b` did, except that the words of a phrase may also be joined by
// punctuation ("customer-service" finds "customer service").
export function createSkillDetector(skillNames: string[]): (text: string) => string[] {
  const plain = new Map<string, string[]>()
  const special: { name: string; pattern: RegExp }[] = []
  let maxWords = 1

  for (const name of skillNames) {
    const key = name.trim().replace(/\s+/g, ' ').toLowerCase()
    if (!key) continue
    const words = key.split(' ').length
    if (PLAIN_NAME.test(key) && words <= MAX_PLAIN_WORDS) {
      const names = plain.get(key)
      if (names) names.push(name)
      else plain.set(key, [name])
      maxWords = Math.max(maxWords, words)
    } else {
      special.push({ name, pattern: new RegExp(`\\b${escapeRegExp(name)}\\b`, 'i') })
    }
  }

  return function detect(text: string): string[] {
    const found = new Set<string>()
    const tokens = text.toLowerCase().match(WORD) ?? []
    for (let start = 0; start < tokens.length; start++) {
      let phrase = ''
      for (let length = 1; length <= maxWords && start + length <= tokens.length; length++) {
        phrase = length === 1 ? tokens[start] : `${phrase} ${tokens[start + length - 1]}`
        const names = plain.get(phrase)
        if (names) for (const name of names) found.add(name)
      }
    }
    for (const { name, pattern } of special) {
      if (pattern.test(text)) found.add(name)
    }
    return skillNames.filter((name) => found.has(name))
  }
}

export function detectSkillsFromTaxonomy(text: string, skillNames: string[]): string[] {
  return createSkillDetector(skillNames)(text)
}
