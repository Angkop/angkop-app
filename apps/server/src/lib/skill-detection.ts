// Best-effort only: used as a fallback when a source listing's own `tags` array is sparse
// or empty, by matching the free-text description against skill names already recorded in
// the Skill table (populated from real user profiles across every industry on the
// platform — see schema.prisma `model Skill`), not a hardcoded list. This keeps detection
// from being biased toward any one field (e.g. tech) and lets it grow on its own as more
// users across more industries join. Never replaces source tags — only tops them up (see
// write-listing.ts).
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Skills whose name is also an everyday word or a lone letter ("go above and beyond", "R&D",
// "excel at sales"), spelled the way a posting writes the skill.
const AMBIGUOUS_SKILLS = new Map(
  [
    'Go', 'R', 'C', 'Excel', 'Word', 'Access', 'Outlook', 'Teams', 'Swift', 'Rust', 'Dart', 'Spark', 'Express',
    'Chef', 'Puppet', 'Unity', 'Sketch', 'Flash', 'Scratch', 'Ruby', 'Spring', 'Notion', 'Slack', 'Flask', 'Bash'
  ].map((name) => [name.toLowerCase(), name])
)

// What makes an ambiguous name read as a skill: it is one item of a list ("Python, Go and Rust",
// "experience in R."), or a word next to it says so ("Microsoft Excel", "Go developer", "Express.js").
const LIST_ITEM_BEFORE = '(?:[,/(;:•|]\\s*|\\b(?:and|or|in|with|using|of|like|e\\.g\\.)\\s+)'
const LIST_ITEM_AFTER = '(?=\\s*(?:[,/);:•|]|\\.(?:\\s|$)|$|\\n)|\\s+(?:and|or)\\s)'
const NAMED_BEFORE = '\\b(?:Microsoft|MS|Advanced|advanced)\\s+'
const NAMED_AFTER =
  '(?=\\s+(?:skills?|proficiency|programming|programmer|developers?|engineers?|language|scripts?|scripting|spreadsheets?|formulas?|macros?)\\b)'

function ambiguousPattern(name: string): RegExp {
  // Case-sensitive, and never part of a longer name ("C++", "C#", "R&D", "Go-to-market").
  const bare = `(?<![\\p{L}\\p{N}&+#-])${escapeRegExp(name)}(?![\\p{L}\\p{N}&+#-])`
  return new RegExp(
    `${bare}(?=\\.js\\b)|${LIST_ITEM_BEFORE}${bare}${LIST_ITEM_AFTER}|(?:^|\\n)\\s*${bare}(?=\\s*[,/;])|${NAMED_BEFORE}${bare}|${bare}${NAMED_AFTER}`,
    'u'
  )
}

// \b only works next to a letter or digit, so it never matches the end of "C++" or the start of
// ".NET". These check that the name isn't inside a longer word instead.
function plainPattern(name: string): RegExp {
  const after = /[+#]$/.test(name) ? '' : '(?![+#])'
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(name)}${after}(?![\\p{L}\\p{N}_])`, 'iu')
}

const patterns = new Map<string, RegExp>()

function patternFor(name: string): RegExp {
  let pattern = patterns.get(name)
  if (!pattern) {
    const ambiguous = AMBIGUOUS_SKILLS.get(name.toLowerCase())
    pattern = ambiguous ? ambiguousPattern(ambiguous) : plainPattern(name)
    patterns.set(name, pattern)
  }
  return pattern
}

export function detectSkillsFromTaxonomy(text: string, skillNames: string[]): string[] {
  return skillNames.filter((name) => name.trim() !== '' && patternFor(name).test(text))
}
