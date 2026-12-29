import { EMPLOYMENT_TYPE_LABELS, LANGUAGE_PROFICIENCY_LABELS } from '@angkop/shared'
import type { MeProfile, MeQueryResult } from '@/hooks/use-profile-editor'
import { formatEducationPeriod, formatExperiencePeriod, formatMonthYear } from '@/modules/profile-page/utils'
import { UNCATEGORIZED_SKILLS_LABEL } from '../constants'
import type { ResumeContent, ResumeEntry, ResumeSkillGroup } from '../types'
import { hasUnprintableText, toPrintableText } from './printable-text'

function joinParts(parts: (string | null | undefined)[], separator: string): string {
  return parts.map(toPrintableText).filter(Boolean).join(separator)
}

// ISO dates sort correctly as text. Missing dates go last.
function newestFirst(a: string | null, b: string | null): number {
  return (b ?? '').localeCompare(a ?? '')
}

function experienceEntries(experience: MeProfile['experience']): ResumeEntry[] {
  // A job with no end date is ongoing, the same way formatExperiencePeriod prints it.
  const isOngoing = (item: MeProfile['experience'][number]) => item.current || !item.endDate
  return [...experience]
    .sort((a, b) => {
      const ongoingOrder = Number(isOngoing(b)) - Number(isOngoing(a))
      if (ongoingOrder !== 0) return ongoingOrder
      const endOrder = isOngoing(a) ? 0 : newestFirst(a.endDate, b.endDate)
      return endOrder || newestFirst(a.startDate, b.startDate)
    })
    .map((item) => ({
      title: toPrintableText(item.title),
      subtitle: joinParts(
        [item.company, item.location, item.employmentType ? EMPLOYMENT_TYPE_LABELS[item.employmentType] : null],
        ' · '
      ),
      period: formatExperiencePeriod(item.startDate, item.endDate, item.current),
      description: toPrintableText(item.description),
      link: ''
    }))
}

function educationEntries(education: MeProfile['education']): ResumeEntry[] {
  // Still studying (a start year only) counts as the most recent.
  const sortYear = (item: MeProfile['education'][number]) => item.endYear ?? (item.startYear ? Infinity : 0)
  return [...education]
    .sort((a, b) => {
      const [yearA, yearB] = [sortYear(a), sortYear(b)]
      return yearA === yearB ? (b.startYear ?? 0) - (a.startYear ?? 0) : yearB - yearA
    })
    .map((item) => {
      const degree = joinParts([item.degree, item.fieldOfStudy], ', ')
      const school = toPrintableText(item.school)
      return {
        title: degree || school,
        subtitle: degree ? school : '',
        period: formatEducationPeriod(item.startYear, item.endYear),
        description: toPrintableText(item.description),
        link: ''
      }
    })
}

function projectEntries(projects: MeProfile['projects']): ResumeEntry[] {
  return [...projects]
    .sort((a, b) => newestFirst(a.endDate ?? a.startDate, b.endDate ?? b.startDate))
    .map((item) => ({
      title: toPrintableText(item.name),
      subtitle: joinParts(item.technologies, ', '),
      period: [item.startDate, item.endDate].flatMap((date) => (date ? [formatMonthYear(date)] : [])).join(' - '),
      description: toPrintableText(item.description),
      link: toPrintableText(item.url)
    }))
}

function certificationEntries(certifications: MeProfile['certifications']): ResumeEntry[] {
  return [...certifications]
    .sort((a, b) => newestFirst(a.issueDate, b.issueDate))
    .map((item) => ({
      title: toPrintableText(item.name),
      subtitle: joinParts([item.issuer, item.credentialId ? `ID ${item.credentialId}` : null], ' · '),
      period: joinParts(
        [
          item.issueDate ? formatMonthYear(item.issueDate) : null,
          item.expirationDate ? `Expires ${formatMonthYear(item.expirationDate)}` : null
        ],
        ' · '
      ),
      description: '',
      link: toPrintableText(item.credentialUrl)
    }))
}

function groupSkills(skills: MeProfile['skills']): ResumeSkillGroup[] {
  const groups = new Map<string, string[]>()
  for (const skill of skills) {
    const name = toPrintableText(skill.name)
    if (!name) continue
    const category = toPrintableText(skill.category) || UNCATEGORIZED_SKILLS_LABEL
    groups.set(category, [...(groups.get(category) ?? []), name])
  }
  // Biggest group first, uncategorized always last.
  return [...groups]
    .map(([category, names]) => ({ category, skills: names }))
    .sort((a, b) => {
      const otherOrder =
        Number(a.category === UNCATEGORIZED_SKILLS_LABEL) - Number(b.category === UNCATEGORIZED_SKILLS_LABEL)
      return otherOrder || b.skills.length - a.skills.length
    })
}

export function buildResumeContent({ email, name, profile }: MeQueryResult['me']): ResumeContent {
  // Preferences and the imported file's name never appear on a resume.
  const printedProfile = profile ? { ...profile, preferences: null, resumeFileName: null } : null

  return {
    name: toPrintableText(name) || email,
    headline: toPrintableText(profile?.headline),
    contact: [email, toPrintableText(profile?.location)].filter(Boolean),
    summary: toPrintableText(profile?.about),
    experience: experienceEntries(profile?.experience ?? []),
    education: educationEntries(profile?.education ?? []),
    projects: projectEntries(profile?.projects ?? []),
    certifications: certificationEntries(profile?.certifications ?? []),
    skills: (profile?.skills ?? []).map((skill) => toPrintableText(skill.name)).filter(Boolean),
    skillGroups: groupSkills(profile?.skills ?? []),
    languages: (profile?.languages ?? []).flatMap((item) => {
      const language = toPrintableText(item.language)
      if (!language) return []
      return [item.proficiency ? `${language} (${LANGUAGE_PROFICIENCY_LABELS[item.proficiency]})` : language]
    }),
    hasOmittedCharacters: hasUnprintableText(JSON.stringify([name, printedProfile]))
  }
}

// What a profile still needs before a resume is worth making: something the user can do, and
// something that backs it up. Empty when the profile has enough.
export function missingResumeDetails(content: ResumeContent): string[] {
  const missing: string[] = []
  if (content.skills.length === 0) missing.push('at least one skill')
  if (content.experience.length + content.education.length + content.projects.length === 0) {
    missing.push('your education, a job or a project')
  }
  return missing
}
