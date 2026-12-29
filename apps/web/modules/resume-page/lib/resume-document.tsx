import type { ReactNode } from 'react'
import { Document, Link, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { RESUME_SECTION_ORDER, RESUME_SECTION_TITLES } from '../constants'
import type { ResumeColors, ResumeContent, ResumeEntry, ResumeFormat, ResumeSectionKey } from '../types'

export const RESUME_FONT_FAMILY = ['Inter', 'Inter Ext']

// Space (in points) that must be left under a heading, so it never sits alone at a page's end.
const HEADING_PRESENCE = 56
const ENTRY_PRESENCE = 28

// These are the PDF renderer's own styles, not DOM inline styles. Colors come from design tokens.
function createStyles(colors: ResumeColors) {
  return StyleSheet.create({
    page: {
      paddingVertical: 42,
      paddingHorizontal: 48,
      fontFamily: RESUME_FONT_FAMILY,
      fontSize: 10,
      lineHeight: 1.45,
      color: colors.text,
      backgroundColor: colors.paper
    },
    name: { fontSize: 22, fontWeight: 700, lineHeight: 1.2 },
    headline: { fontSize: 11.5, fontWeight: 600, color: colors.accent, marginTop: 3 },
    contact: { fontSize: 9.5, color: colors.muted, marginTop: 4 },
    section: { marginTop: 15 },
    sectionTitle: {
      fontSize: 11.5,
      fontWeight: 700,
      color: colors.accent,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
      paddingBottom: 3,
      marginBottom: 6
    },
    entry: { marginBottom: 9 },
    entryHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
    entryTitle: { flex: 1, fontSize: 10.5, fontWeight: 600 },
    entryPeriod: { fontSize: 9.5, color: colors.muted },
    entrySubtitle: { color: colors.muted },
    entryDescription: { marginTop: 3 },
    entryLink: { fontSize: 9.5, color: colors.accent, textDecoration: 'none', marginTop: 2 },
    skillGroup: { flexDirection: 'row', gap: 12, marginBottom: 4 },
    skillCategory: { width: 120, fontWeight: 600 },
    skillNames: { flex: 1 }
  })
}

type ResumeStyles = ReturnType<typeof createStyles>

function Entry({ entry, styles }: { entry: ResumeEntry; styles: ResumeStyles }) {
  return (
    <View style={styles.entry}>
      <View wrap={false} minPresenceAhead={entry.description ? ENTRY_PRESENCE : 0}>
        <View style={styles.entryHeading}>
          <Text style={styles.entryTitle}>{entry.title}</Text>
          {entry.period ? <Text style={styles.entryPeriod}>{entry.period}</Text> : null}
        </View>
        {entry.subtitle ? <Text style={styles.entrySubtitle}>{entry.subtitle}</Text> : null}
      </View>
      {entry.description ? <Text style={styles.entryDescription}>{entry.description}</Text> : null}
      {/^https?:\/\//i.test(entry.link) ? (
        <Link src={entry.link} style={styles.entryLink}>
          {entry.link}
        </Link>
      ) : null}
    </View>
  )
}

function entryList(entries: ResumeEntry[], styles: ResumeStyles): ReactNode {
  if (entries.length === 0) return null
  return entries.map((entry, index) => <Entry key={index} entry={entry} styles={styles} />)
}

// Null when the profile has nothing for the section, so its heading is never drawn either.
function sectionBody(key: ResumeSectionKey, content: ResumeContent, styles: ResumeStyles): ReactNode {
  switch (key) {
    case 'summary':
      return content.summary ? <Text>{content.summary}</Text> : null
    case 'experience':
      return entryList(content.experience, styles)
    case 'workHistory':
      return entryList(
        content.experience.map((entry) => ({ ...entry, description: '' })),
        styles
      )
    case 'education':
      return entryList(content.education, styles)
    case 'projects':
      return entryList(content.projects, styles)
    case 'certifications':
      return entryList(content.certifications, styles)
    case 'skills':
      return content.skills.length > 0 ? <Text>{content.skills.join(', ')}</Text> : null
    case 'skillGroups':
      if (content.skillGroups.length === 0) return null
      // One group needs no category label beside it.
      if (content.skillGroups.length === 1) return <Text>{content.skills.join(', ')}</Text>
      return content.skillGroups.map((group) => (
        <View key={group.category} style={styles.skillGroup}>
          <Text style={styles.skillCategory}>{group.category}</Text>
          <Text style={styles.skillNames}>{group.skills.join(', ')}</Text>
        </View>
      ))
    case 'languages':
      return content.languages.length > 0 ? <Text>{content.languages.join(', ')}</Text> : null
  }
}

export function ResumeDocument({
  content,
  format,
  colors
}: {
  content: ResumeContent
  format: ResumeFormat
  colors: ResumeColors
}) {
  const styles = createStyles(colors)

  return (
    <Document title={`${content.name} - Resume`} author={content.name}>
      <Page size="A4" style={styles.page}>
        <View>
          <Text style={styles.name}>{content.name}</Text>
          {content.headline ? <Text style={styles.headline}>{content.headline}</Text> : null}
          <Text style={styles.contact}>{content.contact.join('  |  ')}</Text>
        </View>
        {RESUME_SECTION_ORDER[format].map((key) => {
          const body = sectionBody(key, content, styles)
          if (!body) return null
          return (
            <View key={key} style={styles.section}>
              <Text style={styles.sectionTitle} minPresenceAhead={HEADING_PRESENCE}>
                {RESUME_SECTION_TITLES[key]}
              </Text>
              {body}
            </View>
          )
        })}
      </Page>
    </Document>
  )
}
