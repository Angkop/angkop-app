const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  ndash: '–', mdash: '—', hellip: '…', bull: '•', middot: '·', copy: '©', reg: '®', trade: '™', eacute: 'é', ntilde: 'ñ'
}
const MAX_CODE_POINT = 0x10ffff

function decodeEntities(text: string): string {
  return text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (entity, hex, decimal, name) => {
    if (name) return NAMED_ENTITIES[name.toLowerCase()] ?? entity
    const code = hex ? parseInt(hex, 16) : Number(decimal)
    return code > 0 && code <= MAX_CODE_POINT ? String.fromCodePoint(code) : entity
  })
}

// The start of a job description as one plain-text line: markup stripped, whitespace collapsed,
// cut at a word boundary. Sources write descriptions as HTML or Markdown, so it's cleaned before
// it's measured. Returns an empty string for a description with no text in it.
export function summarizeDescription(description: string, maxLength: number): string {
  const text = decodeEntities(description.replace(/<[^>]*>/g, ' '))
    .replace(/[*_#>`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= maxLength) return text

  const clipped = text.slice(0, maxLength)
  const lastSpace = clipped.lastIndexOf(' ')
  return `${(lastSpace > 0 ? clipped.slice(0, lastSpace) : clipped).replace(/[\s,.;:-]+$/, '')}…`
}
