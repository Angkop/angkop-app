// Decides whether a profile edit only fixed spelling, case, punctuation or spacing, so the saved
// profile embedding (and every score, skill gap and match insight computed from it) can be kept
// instead of recomputed. Deliberately strict and deterministic: a change that might mean
// something different always counts as a real edit.
//
// Embedding similarity is not used for this on purpose. On a long profile, adding a whole new
// skill moves the embedding very little, so a "98% similar" threshold would treat real changes
// as typos.

// At most this many words may differ for an edit to count as cosmetic.
export const MAX_COSMETIC_WORD_EDITS = 5

// Words shorter than this must match exactly: in short words one letter is often a different
// word entirely ("C" vs "R", "Go" vs "Git").
export const MIN_FUZZY_WORD_LENGTH = 4

// Words of this length or longer may differ by 2 characters; shorter ones by 1.
export const LONG_WORD_LENGTH = 8

// Lowercases and splits into words. Everything other than letters, digits, `+` and `#` is a
// separator, so punctuation and spacing differences disappear while C++ and C# stay distinct
// from C.
function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}+#]+/u)
    .filter((word) => word.length > 0)
}

// Optimal string alignment distance: insertions, deletions, substitutions and swaps of two
// neighbouring characters each cost 1, so "recieve" -> "receive" is a single edit.
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1
  const cols = b.length + 1
  const table: number[][] = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => (row === 0 ? col : col === 0 ? row : 0))
  )
  for (let row = 1; row < rows; row++) {
    for (let col = 1; col < cols; col++) {
      const cost = a[row - 1] === b[col - 1] ? 0 : 1
      let best = Math.min(table[row - 1][col] + 1, table[row][col - 1] + 1, table[row - 1][col - 1] + cost)
      if (row > 1 && col > 1 && a[row - 1] === b[col - 2] && a[row - 2] === b[col - 1]) {
        best = Math.min(best, table[row - 2][col - 2] + 1)
      }
      table[row][col] = best
    }
  }
  return table[rows - 1][cols - 1]
}

function isTypoFix(before: string, after: string): boolean {
  if (Math.min(before.length, after.length) < MIN_FUZZY_WORD_LENGTH) return false
  // Digits are never fuzzy: "2 years" vs "5 years" is a real change.
  if (/\p{N}/u.test(before) || /\p{N}/u.test(after)) return false
  const allowed = Math.min(before.length, after.length) >= LONG_WORD_LENGTH ? 2 : 1
  return editDistance(before, after) <= allowed
}

// True when `after` differs from `before` only cosmetically: case, punctuation, spacing, and
// up to MAX_COSMETIC_WORD_EDITS small typo fixes. No word may be added, removed or reordered.
export function isCosmeticEdit(before: string, after: string): boolean {
  const beforeWords = words(before)
  const afterWords = words(after)
  if (beforeWords.length !== afterWords.length) return false

  let edits = 0
  for (const [index, word] of beforeWords.entries()) {
    const other = afterWords[index]
    if (word === other) continue
    if (!isTypoFix(word, other)) return false
    edits++
    if (edits > MAX_COSMETIC_WORD_EDITS) return false
  }
  return true
}
