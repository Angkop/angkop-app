import { Font, pdf } from '@react-pdf/renderer'
import type { ResumeContent, ResumeFormat } from '../types'
import { readResumeColors } from './resume-colors'
import { ResumeDocument } from './resume-document'

// Longer than any real word, so only links and unbroken strings are ever split across lines.
const MAX_UNBROKEN_LENGTH = 40

// The .woff files on purpose: the PDF font embedder crashes on accented letters from .woff2.
// Latin Ext carries what plain Latin lacks, such as the peso sign.
Font.register({
  family: 'Inter',
  fonts: [
    { src: new URL('@fontsource/inter/files/inter-latin-400-normal.woff', import.meta.url).href, fontWeight: 400 },
    { src: new URL('@fontsource/inter/files/inter-latin-600-normal.woff', import.meta.url).href, fontWeight: 600 },
    { src: new URL('@fontsource/inter/files/inter-latin-700-normal.woff', import.meta.url).href, fontWeight: 700 }
  ]
})
Font.register({
  family: 'Inter Ext',
  fonts: [
    { src: new URL('@fontsource/inter/files/inter-latin-ext-400-normal.woff', import.meta.url).href, fontWeight: 400 },
    { src: new URL('@fontsource/inter/files/inter-latin-ext-600-normal.woff', import.meta.url).href, fontWeight: 600 },
    { src: new URL('@fontsource/inter/files/inter-latin-ext-700-normal.woff', import.meta.url).href, fontWeight: 700 }
  ]
})
// Words stay whole instead of being hyphenated by the library's default.
Font.registerHyphenationCallback((word) =>
  word.length > MAX_UNBROKEN_LENGTH ? (word.match(/.{1,20}/gu) ?? [word]) : [word]
)

export function renderResumePdf(content: ResumeContent, format: ResumeFormat): Promise<Blob> {
  return pdf(<ResumeDocument content={content} format={format} colors={readResumeColors()} />).toBlob()
}
