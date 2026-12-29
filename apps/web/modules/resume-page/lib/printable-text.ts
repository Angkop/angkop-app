// Everything the bundled Inter files (latin + latin-ext) have a glyph for, minus rare phonetic
// letters. The PDF library prints a wrong letter, not a blank, for anything outside this set.
const UNPRINTABLE_PATTERN =
  /[^\n\u0020-\u007e\u00a0-\u00ac\u00ae-\u0148\u014a-\u01c3\u01c5-\u0233\u1e00-\u1e9b\u1ef2-\u1eff\u2013\u2014\u2018-\u201a\u201c-\u201e\u2020\u2022\u2026\u2032\u2033\u2039\u203a\u2044\u20a0-\u20af\u20b1-\u20b5\u20b8-\u20ba\u20bc-\u20bf\u2113\u2122\u2191\u2193\u2212]/gu

// Characters that often come along when text is pasted from Word or a website, and their
// closest printable match. \uf0b7 and \uf0a7 are Word's own bullets.
const REPLACEMENTS: [RegExp, string][] = [
  [/\r\n?/g, '\n'],
  [/[\t\u2000-\u200a\u202f\u3000]/g, ' '],
  [/[\u2010-\u2012]/g, '-'],
  [/\u2015/g, '\u2014'],
  [/[\u2023\u2043\u2219\u25a0\u25aa\u25cb\u25cf\u25e6\u2713\u2714\u27a2\u27a4\uf0a7\uf0b7]/g, '\u2022'],
  [/[\u2192\u21d2]/g, '->'],
  // Invisible: soft hyphen, zero-width characters and emoji variation marks.
  [/[\u00ad\u200b-\u200d\ufe0f\ufeff]/g, '']
]

function withReplacements(value: string): string {
  return REPLACEMENTS.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), value.normalize('NFC'))
}

// An accented letter without a glyph keeps its base letter. Anything else is left out.
function printableFallback(character: string): string {
  return character.normalize('NFD').replace(UNPRINTABLE_PATTERN, '')
}

export function toPrintableText(value: string | null | undefined): string {
  return withReplacements(value ?? '')
    .replace(UNPRINTABLE_PATTERN, printableFallback)
    .trim()
}

export function hasUnprintableText(value: string): boolean {
  return withReplacements(value).search(UNPRINTABLE_PATTERN) !== -1
}
