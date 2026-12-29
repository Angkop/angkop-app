import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Packer,
  Paragraph,
  Tab,
  TabStopType,
  TextRun,
  type IRunOptions,
  type ParagraphChild
} from 'docx'
import { RESUME_SECTION_ORDER, RESUME_SECTION_TITLES } from '../constants'
import type { ResumeColors, ResumeContent, ResumeEntry, ResumeFormat, ResumeSectionKey } from '../types'
import { readResumeColors } from './resume-colors'

// Word uses the fonts installed on the reader's computer, so this is one nearly everyone has.
const FONT = 'Arial'

// Word measures in twentieths of a point. Same A4 page and margins as the PDF.
const TWIPS_PER_POINT = 20
const PAGE = { width: 11906, height: 16838 }
const MARGIN = { vertical: 42 * TWIPS_PER_POINT, horizontal: 48 * TWIPS_PER_POINT }
const CONTENT_WIDTH = PAGE.width - 2 * MARGIN.horizontal
const SKILL_CATEGORY_WIDTH = 132 * TWIPS_PER_POINT

// Font sizes are in half-points.
const SIZE = { name: 44, heading: 23, headline: 23, entryTitle: 21, body: 20, small: 19 }

// Font and size are set on every run as well as in the document defaults, which some viewers ignore.
function run(options: IRunOptions): TextRun {
  return new TextRun({ font: FONT, size: SIZE.body, ...options })
}

// One paragraph per line, so a pasted list stays easy to edit in Word.
function textParagraphs(text: string, after = 0): Paragraph[] {
  const lines = text.split('\n')
  return lines.map(
    (line, index) => new Paragraph({ children: [run({ text: line })], spacing: { after: index === lines.length - 1 ? after : 0 } })
  )
}

function entryParagraphs(entry: ResumeEntry, colors: ResumeColors): Paragraph[] {
  const hasLink = /^https?:\/\//i.test(entry.link)
  const paragraphs: Paragraph[] = []

  const titleRuns: ParagraphChild[] = [run({ text: entry.title, bold: true, size: SIZE.entryTitle })]
  if (entry.period) {
    titleRuns.push(run({ children: [new Tab(), entry.period], color: colors.muted, size: SIZE.small }))
  }
  paragraphs.push(
    new Paragraph({
      children: titleRuns,
      tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_WIDTH }],
      keepNext: Boolean(entry.subtitle || entry.description || hasLink),
      keepLines: true,
      spacing: { before: 120 }
    })
  )
  if (entry.subtitle) {
    paragraphs.push(
      new Paragraph({
        children: [run({ text: entry.subtitle, color: colors.muted })],
        keepNext: Boolean(entry.description || hasLink),
        spacing: { after: 40 }
      })
    )
  }
  if (entry.description) paragraphs.push(...textParagraphs(entry.description, 40))
  if (hasLink) {
    paragraphs.push(
      new Paragraph({
        children: [
          new ExternalHyperlink({
            link: entry.link,
            children: [run({ text: entry.link, color: colors.accent, size: SIZE.small })]
          })
        ]
      })
    )
  }
  return paragraphs
}

// Empty when there is nothing for the section, so its heading is never written either.
function sectionParagraphs(key: ResumeSectionKey, content: ResumeContent, colors: ResumeColors): Paragraph[] {
  const entries = (items: ResumeEntry[]) => items.flatMap((entry) => entryParagraphs(entry, colors))
  const list = (items: string[]) => (items.length > 0 ? textParagraphs(items.join(', ')) : [])

  switch (key) {
    case 'summary':
      return content.summary ? textParagraphs(content.summary) : []
    case 'experience':
      return entries(content.experience)
    case 'workHistory':
      return entries(content.experience.map((entry) => ({ ...entry, description: '' })))
    case 'education':
      return entries(content.education)
    case 'projects':
      return entries(content.projects)
    case 'certifications':
      return entries(content.certifications)
    case 'skills':
      return list(content.skills)
    case 'skillGroups':
      if (content.skillGroups.length <= 1) return list(content.skills)
      return content.skillGroups.map(
        (group) =>
          new Paragraph({
            children: [
              run({ text: group.category, bold: true }),
              run({ children: [new Tab(), group.skills.join(', ')] })
            ],
            tabStops: [{ type: TabStopType.LEFT, position: SKILL_CATEGORY_WIDTH }],
            indent: { left: SKILL_CATEGORY_WIDTH, hanging: SKILL_CATEGORY_WIDTH },
            spacing: { after: 80 }
          })
      )
    case 'languages':
      return list(content.languages)
  }
}

export function renderResumeDocx(content: ResumeContent, format: ResumeFormat): Promise<Blob> {
  const colors = readResumeColors()

  const children: Paragraph[] = [
    new Paragraph({
      children: [run({ text: content.name, bold: true, size: SIZE.name })],
      alignment: AlignmentType.LEFT
    })
  ]
  if (content.headline) {
    children.push(
      new Paragraph({
        children: [run({ text: content.headline, bold: true, size: SIZE.headline, color: colors.accent })],
        spacing: { before: 60 }
      })
    )
  }
  if (content.contact.length > 0) {
    children.push(
      new Paragraph({
        children: [run({ text: content.contact.join('  |  '), size: SIZE.small, color: colors.muted })],
        spacing: { before: 60 }
      })
    )
  }

  for (const key of RESUME_SECTION_ORDER[format]) {
    const body = sectionParagraphs(key, content, colors)
    if (body.length === 0) continue
    children.push(
      new Paragraph({
        style: 'ResumeSection',
        children: [run({ text: RESUME_SECTION_TITLES[key], bold: true, size: SIZE.heading, color: colors.accent })],
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 3, color: colors.line } }
      }),
      ...body
    )
  }

  const file = new Document({
    title: `${content.name} - Resume`,
    creator: content.name,
    styles: {
      default: {
        document: { run: { font: FONT, size: SIZE.body, color: colors.text }, paragraph: { spacing: { line: 290 } } }
      },
      paragraphStyles: [
        {
          id: 'ResumeSection',
          name: 'Resume Section',
          basedOn: 'Normal',
          next: 'Normal',
          // The outline level makes these real headings for Word's navigation and screen readers.
          paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, outlineLevel: 0 }
        }
      ]
    },
    sections: [
      {
        properties: {
          page: {
            size: PAGE,
            margin: {
              top: MARGIN.vertical,
              bottom: MARGIN.vertical,
              left: MARGIN.horizontal,
              right: MARGIN.horizontal
            }
          }
        },
        children
      }
    ]
  })
  return Packer.toBlob(file)
}
