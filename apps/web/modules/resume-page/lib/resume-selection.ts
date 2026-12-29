import type { ResumeContent, ResumeEntry } from '../types'

export type ResumeOption = { id: string; label: string; detail: string }
export type ResumeOptionGroup = { key: string; title: string; options: ResumeOption[] }

// Ids come from what the item says, not its position, so a choice survives a profile edit that
// adds or reorders entries. Only left-out ids are stored: anything new is included by default.
const HEADLINE_ID = 'headline'
const SUMMARY_ID = 'summary'
const contactId = (value: string) => `contact:${value}`
const skillId = (value: string) => `skill:${value}`
const languageId = (value: string) => `language:${value}`
const entryId = (section: string, entry: ResumeEntry) =>
  [section, entry.title, entry.subtitle, entry.period].join(':')

function entryOptions(section: string, entries: ResumeEntry[]): ResumeOption[] {
  return entries.map((entry) => ({
    id: entryId(section, entry),
    label: entry.title,
    detail: [entry.subtitle, entry.period].filter(Boolean).join(' · ')
  }))
}

function textOptions(values: string[], idOf: (value: string) => string): ResumeOption[] {
  return values.map((value) => ({ id: idOf(value), label: value, detail: '' }))
}

// Everything the user can leave out, one group per section that has something in it.
export function resumeOptionGroups(content: ResumeContent): ResumeOptionGroup[] {
  const groups: ResumeOptionGroup[] = [
    {
      key: 'details',
      title: 'Personal details',
      options: [
        ...(content.headline ? [{ id: HEADLINE_ID, label: content.headline, detail: 'Headline' }] : []),
        ...textOptions(content.contact, contactId)
      ]
    },
    {
      key: 'summary',
      title: 'Summary',
      options: content.summary ? [{ id: SUMMARY_ID, label: 'About you', detail: content.summary }] : []
    },
    { key: 'experience', title: 'Work experience', options: entryOptions('experience', content.experience) },
    { key: 'education', title: 'Education', options: entryOptions('education', content.education) },
    { key: 'projects', title: 'Projects', options: entryOptions('projects', content.projects) },
    {
      key: 'certifications',
      title: 'Certifications',
      options: entryOptions('certifications', content.certifications)
    },
    { key: 'skills', title: 'Skills', options: textOptions(content.skills, skillId) },
    { key: 'languages', title: 'Languages', options: textOptions(content.languages, languageId) }
  ]
  return groups.filter((group) => group.options.length > 0)
}

export function applyResumeSelection(content: ResumeContent, excluded: ReadonlySet<string>): ResumeContent {
  const keepEntries = (section: string, entries: ResumeEntry[]) =>
    entries.filter((entry) => !excluded.has(entryId(section, entry)))
  const keepSkills = (skills: string[]) => skills.filter((skill) => !excluded.has(skillId(skill)))

  return {
    ...content,
    headline: excluded.has(HEADLINE_ID) ? '' : content.headline,
    contact: content.contact.filter((value) => !excluded.has(contactId(value))),
    summary: excluded.has(SUMMARY_ID) ? '' : content.summary,
    experience: keepEntries('experience', content.experience),
    education: keepEntries('education', content.education),
    projects: keepEntries('projects', content.projects),
    certifications: keepEntries('certifications', content.certifications),
    skills: keepSkills(content.skills),
    skillGroups: content.skillGroups
      .map((group) => ({ ...group, skills: keepSkills(group.skills) }))
      .filter((group) => group.skills.length > 0),
    languages: content.languages.filter((language) => !excluded.has(languageId(language)))
  }
}

// False when only the name and contact line are left.
export function hasResumeSections(content: ResumeContent): boolean {
  return (
    content.summary !== '' ||
    [
      content.experience,
      content.education,
      content.projects,
      content.certifications,
      content.skills,
      content.languages
    ].some((items) => items.length > 0)
  )
}
