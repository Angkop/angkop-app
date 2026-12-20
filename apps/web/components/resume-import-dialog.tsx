'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Award,
  Briefcase,
  FileText,
  FolderGit2,
  GraduationCap,
  Languages as LanguagesIcon,
  MapPin,
  TrendingUp,
  UserRound,
  Wrench,
  Zap,
  type LucideIcon
} from 'lucide-react'
import { isApiErrorCode, type ParsedResumeProfile } from '@angkop/shared'
import { useFormatter, useTranslations, type Messages } from 'next-intl'
import { FileDropzone } from '@/components/common/file-upload/file-dropzone'
import { FilePreviewList } from '@/components/common/file-upload/file-preview-list'
import { API_URL } from '@/constants/api'
import { useErrorDescription } from '@/hooks/use-error-description'
import { ApiError } from '@/lib/api-error'
import { formatMonthYear, type Formatter } from '@/lib/format'
import { getStoredToken } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader
} from '@/components/ui/dialog'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { ErrorMessage } from '@/components/error-message'
import { BrandLoader } from '@/components/brand-loader'
import { StepProgress } from '@/components/step-progress'

const PARSING_STEP_KEYS = ['uploading', 'reading', 'extracting', 'matching'] satisfies (keyof Messages['resumeImport']['loadingSteps'])[]

type FileSelectionError = 'invalidFileType' | 'fileTooLarge'

type Stage = 'upload' | 'parsing' | 'review' | 'error'

type ParseResult = { parsed: ParsedResumeProfile; cacheHit: boolean }

async function requestParsedResume(file: File): Promise<ParseResult> {
  const token = getStoredToken()
  const formData = new FormData()
  formData.append('resume', file)

  const response = await fetch(`${API_URL}/api/resume/parse`, {
    method: 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : undefined,
    body: formData
  })

  if (!response.ok) {
    const body: { error?: string; code?: string } | null = await response.json().catch(() => null)
    const code = body?.code && isApiErrorCode(body.code) ? body.code : 'RESUME_UNREADABLE'
    throw new ApiError(body?.error || "Couldn't read that file as a resume", code)
  }

  const parsed = (await response.json()) as ParsedResumeProfile
  const cacheHit = response.headers.get('X-Resume-Parse-Source') === 'cache'
  return { parsed, cacheHit }
}

const VALID_RESUME_EXTENSIONS = ['.pdf', '.docx']
const MAX_RESUME_SIZE_BYTES = 10 * 1024 * 1024

function validateResumeFile(file: File): FileSelectionError | null {
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!VALID_RESUME_EXTENSIONS.includes(extension)) return 'invalidFileType'
  if (file.size > MAX_RESUME_SIZE_BYTES) return 'fileTooLarge'
  return null
}

// A date-only string like "2022-01-01" parses as UTC midnight, and the formatter reads it in
// Manila time (UTC+8), so every browser shows the same month whatever its own time zone.
function formatParsedMonth(formatter: Formatter, value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : formatMonthYear(formatter, date)
}


function HighlightStat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium break-words text-foreground">{value}</p>
      </div>
    </div>
  )
}

// Long resume descriptions (experience/project bullet points, education notes) stay
// collapsed to a preview by default — everything is still there behind "View more",
// never silently dropped the way a hard truncation would.
function ExpandableText({ text, previewLength = 160 }: { text: string; previewLength?: number }) {
  const translate = useTranslations('resumeImport')
  const [expanded, setExpanded] = useState(false)
  const isLong = text.length > previewLength

  return (
    <p className="mt-1 text-xs text-muted-foreground">
      {expanded || !isLong ? text : `${text.slice(0, previewLength).trimEnd()}…`}
      {isLong ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="ml-1.5 cursor-pointer font-medium text-primary hover:underline"
        >
          {expanded ? translate('viewLess') : translate('viewMore')}
        </button>
      ) : null}
    </p>
  )
}

function SectionTrigger({ icon: Icon, label, count }: { icon: LucideIcon; label: string; count: number }) {
  const translate = useTranslations('resumeImport')

  return (
    <>
      <span className="flex items-center gap-2 text-foreground">
        <Icon className="size-4 text-muted-foreground" />
        {label}
      </span>
      <span className="text-xs text-muted-foreground">{translate('foundCount', { count })}</span>
    </>
  )
}

function EmptySection() {
  const translate = useTranslations('resumeImport')

  return <p className="text-xs text-muted-foreground">{translate('nothingFound')}</p>
}

function ChipList({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className="rounded-full bg-muted px-2.5 py-1 text-xs text-foreground">
          {item}
        </span>
      ))}
    </div>
  )
}

export function ResumeImportDialog({
  open,
  onOpenChange,
  onImport
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImport: (parsed: ParsedResumeProfile, fileName: string) => void
}) {
  const translate = useTranslations()
  const formatter = useFormatter()
  const describeError = useErrorDescription()
  const parsingSteps = useMemo(
    () => PARSING_STEP_KEYS.map((key) => translate(`resumeImport.loadingSteps.${key}`)),
    [translate]
  )
  const [stage, setStage] = useState<Stage>('upload')
  const [parsed, setParsed] = useState<ParsedResumeProfile | null>(null)
  const [isCacheHit, setIsCacheHit] = useState(false)
  const [fileName, setFileName] = useState('')
  const [parseError, setParseError] = useState<Error | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectionError, setSelectionError] = useState<FileSelectionError | null>(null)
  const lastFileRef = useRef<File | null>(null)

  useEffect(() => {
    if (!open) {
      setStage('upload')
      setParsed(null)
      setIsCacheHit(false)
      setFileName('')
      setParseError(null)
      setSelectedFile(null)
      setSelectionError(null)
      lastFileRef.current = null
    }
  }, [open])

  async function runParse(file: File) {
    lastFileRef.current = file
    setFileName(file.name)
    setStage('parsing')
    try {
      const { parsed: result, cacheHit } = await requestParsedResume(file)
      setParsed(result)
      setIsCacheHit(cacheHit)
      setStage('review')
    } catch (error) {
      setParseError(error instanceof Error ? error : null)
      setStage('error')
    }
  }

  function selectFile(file: File) {
    const error = validateResumeFile(file)
    if (error) {
      setSelectionError(error)
      setSelectedFile(null)
      return
    }
    setSelectionError(null)
    setSelectedFile(file)
  }

  function handleRemoveSelectedFile() {
    setSelectedFile(null)
    setSelectionError(null)
  }

  function handleSubmit() {
    if (selectedFile) runParse(selectedFile)
  }

  function handleRetry() {
    if (lastFileRef.current) runParse(lastFileRef.current)
  }

  function formatDateRange(start: string | null, end: string | null, current?: boolean): string {
    const startLabel = formatParsedMonth(formatter, start)
    const endLabel = current ? translate('resumeImport.present') : formatParsedMonth(formatter, end)
    if (!startLabel && !endLabel) return ''
    if (!endLabel) return startLabel
    return translate('resumeImport.period', { start: startLabel, end: endLabel })
  }

  function handleImport() {
    if (!parsed) return
    onImport(parsed, fileName)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size={stage === 'review' ? 'md' : 'sm'}>
        <DialogHeader
          title={translate('resumeImport.title')}
          description={translate('resumeImport.description')}
        />

        {stage === 'upload' ? (
          <div className="space-y-3">
            {!selectedFile ? (
              <FileDropzone
                accept=".pdf,.docx"
                hint={translate('resumeImport.dropzoneHint')}
                invalid={Boolean(selectionError)}
                onFilesSelected={(files) => selectFile(files[0])}
              />
            ) : (
              <FilePreviewList files={[selectedFile]} onRemove={handleRemoveSelectedFile} />
            )}
            {selectionError ? (
              <p className="text-xs text-destructive">{translate(`resumeImport.${selectionError}`)}</p>
            ) : null}
          </div>
        ) : null}

        {stage === 'parsing' ? (
          <div className="rounded-lg border border-border p-5">
            <div className="flex items-center gap-3">
              <FileText className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{fileName}</p>
                <p className="text-xs text-muted-foreground">{translate('resumeImport.reading')}</p>
              </div>
              <BrandLoader size="sm" />
            </div>

            <div className="mt-5 border-t border-border pt-4">
              <StepProgress steps={parsingSteps} />
            </div>
          </div>
        ) : null}

        {stage === 'error' ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-border p-8 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" />
            </span>
            <ErrorMessage>{describeError(parseError)}</ErrorMessage>
          </div>
        ) : null}

        {stage === 'review' && parsed ? (
          <div className="space-y-4">
            {isCacheHit ? (
              <div className="flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-foreground">
                <Zap className="size-3.5" />
                {translate('resumeImport.cacheHit')}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 rounded-lg border border-border p-4 sm:grid-cols-3">
              <HighlightStat
                icon={UserRound}
                label={translate('resumeImport.headline')}
                value={parsed.headline || translate('resumeImport.notFound')}
              />
              <HighlightStat
                icon={TrendingUp}
                label={translate('resumeImport.careerLevel')}
                value={
                  parsed.careerLevel
                    ? translate(`options.careerLevels.${parsed.careerLevel}`)
                    : translate('resumeImport.notFound')
                }
              />
              <HighlightStat
                icon={MapPin}
                label={translate('resumeImport.location')}
                value={parsed.location || translate('resumeImport.notFound')}
              />
            </div>

            <Accordion type="multiple" className="rounded-lg border border-border px-4">
              <AccordionItem value="skills">
                <AccordionTrigger>
                  <SectionTrigger icon={Wrench} label={translate('resumeImport.sections.skills')} count={parsed.skills.length} />
                </AccordionTrigger>
                <AccordionContent>
                  {parsed.skills.length > 0 ? (
                    <ChipList items={parsed.skills.map((skill) => skill.name)} />
                  ) : (
                    <EmptySection />
                  )}
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="education">
                <AccordionTrigger>
                  <SectionTrigger icon={GraduationCap} label={translate('resumeImport.sections.education')} count={parsed.education.length} />
                </AccordionTrigger>
                <AccordionContent>
                  {parsed.education.length > 0 ? (
                    <div className="space-y-3">
                      {parsed.education.map((entry, index) => (
                        <div key={index}>
                          <p className="text-sm font-medium text-foreground">{entry.school}</p>
                          <p className="text-xs text-muted-foreground">
                            {entry.degree && entry.fieldOfStudy
                              ? translate('resumeImport.degreeInField', {
                                  degree: entry.degree,
                                  field: entry.fieldOfStudy
                                })
                              : entry.degree || entry.fieldOfStudy}
                            {entry.startYear || entry.endYear
                              ? ` · ${entry.startYear ?? ''}${entry.endYear ? `-${entry.endYear}` : ''}`
                              : ''}
                          </p>
                          {entry.description ? <ExpandableText text={entry.description} /> : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptySection />
                  )}
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="experience">
                <AccordionTrigger>
                  <SectionTrigger icon={Briefcase} label={translate('resumeImport.sections.experience')} count={parsed.experience.length} />
                </AccordionTrigger>
                <AccordionContent>
                  {parsed.experience.length > 0 ? (
                    <div className="space-y-3">
                      {parsed.experience.map((entry, index) => (
                        <div key={index}>
                          <p className="text-sm font-medium text-foreground">
                            {translate('resumeImport.roleAtCompany', { title: entry.title, company: entry.company })}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {[
                              entry.employmentType ? translate(`options.employmentTypes.${entry.employmentType}`) : '',
                              formatDateRange(entry.startDate, entry.endDate, entry.current)
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                          {entry.description ? <ExpandableText text={entry.description} /> : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptySection />
                  )}
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="certifications">
                <AccordionTrigger>
                  <SectionTrigger icon={Award} label={translate('resumeImport.sections.certifications')} count={parsed.certifications.length} />
                </AccordionTrigger>
                <AccordionContent>
                  {parsed.certifications.length > 0 ? (
                    <div className="space-y-3">
                      {parsed.certifications.map((entry, index) => (
                        <div key={index}>
                          <p className="text-sm font-medium text-foreground">{entry.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {[entry.issuer, formatDateRange(entry.issueDate, entry.expirationDate)]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptySection />
                  )}
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="projects">
                <AccordionTrigger>
                  <SectionTrigger icon={FolderGit2} label={translate('resumeImport.sections.projects')} count={parsed.projects.length} />
                </AccordionTrigger>
                <AccordionContent>
                  {parsed.projects.length > 0 ? (
                    <div className="space-y-3">
                      {parsed.projects.map((entry, index) => (
                        <div key={index}>
                          <p className="text-sm font-medium text-foreground">{entry.name}</p>
                          {entry.description ? <ExpandableText text={entry.description} /> : null}
                          {entry.technologies.length > 0 ? (
                            <div className="mt-1.5">
                              <ChipList items={entry.technologies} />
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptySection />
                  )}
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="languages">
                <AccordionTrigger>
                  <SectionTrigger icon={LanguagesIcon} label={translate('resumeImport.sections.languages')} count={parsed.languages.length} />
                </AccordionTrigger>
                <AccordionContent>
                  {parsed.languages.length > 0 ? (
                    <ChipList
                      items={parsed.languages.map((entry) =>
                        entry.proficiency
                          ? translate('resumeImport.languageWithProficiency', {
                              language: entry.language,
                              proficiency: translate(`options.languageProficiencies.${entry.proficiency}`)
                            })
                          : entry.language
                      )}
                    />
                  ) : (
                    <EmptySection />
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        ) : null}

        <DialogFooter>
          {stage === 'upload' ? (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {translate('resumeImport.cancel')}
              </Button>
              <Button type="button" onClick={handleSubmit} disabled={!selectedFile}>
                {translate('resumeImport.upload')}
              </Button>
            </>
          ) : null}
          {stage === 'error' ? (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {translate('resumeImport.cancel')}
              </Button>
              <Button type="button" onClick={handleRetry}>
                {translate('resumeImport.retry')}
              </Button>
            </>
          ) : null}
          {stage === 'review' ? (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {translate('resumeImport.cancel')}
              </Button>
              <Button type="button" onClick={handleImport}>
                {translate('resumeImport.import')}
              </Button>
            </>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
