'use client'

import { useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@apollo/client/react'
import { ArrowLeft, Check, Sparkles, Target } from 'lucide-react'
import { EmptyState } from '@/components/common/empty-state'
import { Heading } from '@/components/common/typography'
import { ErrorMessage } from '@/components/error-message'
import { Button, buttonVariants } from '@/components/ui/button'
import { useAddProfileSkill } from '@/hooks/use-add-profile-skill'
import { cn } from '@/lib/utils'
import { DemandMeter } from '@/modules/skill-gaps-page/components/demand-meter'
import { FamiliarityMeter } from '@/modules/skill-gaps-page/components/familiarity-meter'
import { CourseList } from './components/course-list'
import { CourseSourcesNote } from './components/course-sources-note'
import { SkillGapDetailSkeleton } from './components/skill-gap-detail-skeleton'
import { useSkillGapExplanation } from './hooks/use-skill-gap-explanation'
import { SKILL_GAP_QUERY } from './queries'
import type { SelectedCourse, SkillGapQueryResult } from './types'

// Only needed once the user actually opens a course.
const CourseSheet = dynamic(() => import('./components/course-sheet').then((mod) => mod.CourseSheet), {
  ssr: false
})

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className='space-y-3'>
      <Heading as='h2' variant='section'>
        {title}
      </Heading>
      {children}
    </section>
  )
}

function ExplanationText({ children }: { children: string | undefined }) {
  if (!children) return null
  return <p className='text-sm leading-relaxed text-foreground'>{children}</p>
}

// One skill from the report: why it matters, the user's head start and the courses that teach it.
// The AI's three answers sit under the same headings, and only appear once the user asks.
export function SkillGapDetailPage({ skill }: { skill: string }) {
  const router = useRouter()
  const [selected, setSelected] = useState<SelectedCourse | null>(null)
  const { addSkill, pendingSkill } = useAddProfileSkill()
  const { explanation, isExplaining, explain } = useSkillGapExplanation(skill)
  const { data, previousData, loading, error, refetch } = useQuery<SkillGapQueryResult>(SKILL_GAP_QUERY, {
    variables: { skill },
    notifyOnNetworkStatusChange: true
  })

  const result = data ?? previousData
  const gap = result?.skillGap

  // Once it's on the profile the skill is no longer a gap, so there is nothing left to show here.
  async function handleAddToProfile() {
    const isAdded = await addSkill(skill)
    if (isAdded) router.push('/skill-gaps')
  }

  return (
    <div>
      <Link
        href='/skill-gaps'
        className='mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground'
      >
        <ArrowLeft className='size-4' />
        Skill Gap Report
      </Link>

      {loading && !result ? (
        <SkillGapDetailSkeleton />
      ) : error && !result ? (
        <ErrorMessage onRetry={refetch} retryLabel='Reload Skill'>
          Could not load {skill}: {error.message}
        </ErrorMessage>
      ) : !gap ? (
        <EmptyState
          icon={Target}
          title={`${skill} is not in your report`}
          description='It may already be on your profile, or none of your saved jobs ask for it any more.'
          action={
            <Link href='/skill-gaps' className={cn(buttonVariants({ size: 'sm' }))}>
              View Skill Gaps
            </Link>
          }
        />
      ) : (
        <>
          <header className='mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-8'>
            <Heading as='h1' variant='hero' className='min-w-0 sm:text-4xl'>
              Add {gap.skill}
            </Heading>
            <div className='flex flex-wrap items-center gap-3'>
              {explanation ? (
                <p className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                  <Sparkles className='size-3.5 text-primary' />
                  Explained by AI
                </p>
              ) : (
                <Button variant='outline' isLoading={isExplaining} onClick={() => void explain()}>
                  <Sparkles className='size-4' />
                  Explain This Skill
                </Button>
              )}
              <Button isLoading={pendingSkill === skill} onClick={() => void handleAddToProfile()}>
                <Check className='size-4' />
                Add to Profile
              </Button>
              <span className='sr-only' aria-live='polite'>
                {isExplaining ? `Writing an explanation for ${skill}` : ''}
              </span>
            </div>
          </header>

          <div className='grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16'>
            <div className='space-y-10'>
              <Section title='Why it matters'>
                <DemandMeter jobCount={gap.jobs.length} savedJobCount={result?.savedJobCount ?? 0} />
                <ExplanationText>{explanation?.whyItMatters}</ExplanationText>
                <ul className='space-y-1.5 text-sm text-muted-foreground'>
                  {gap.jobs.map((job) => (
                    <li key={job.id}>
                      <Link
                        href={`/matches/${job.id}`}
                        className='underline-offset-2 hover:text-foreground hover:underline'
                      >
                        {job.title} at {job.company}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>

              <Section title='Your head start'>
                <FamiliarityMeter gap={gap} />
                <ExplanationText>{explanation?.headStart}</ExplanationText>
              </Section>
            </div>

            <Section title='Where to start'>
              <ExplanationText>{explanation?.firstStep}</ExplanationText>
              <CourseList courses={gap.courses} onSelect={(course) => setSelected({ gap, course })} />
            </Section>
          </div>

          <div className='mt-12'>
            <CourseSourcesNote />
          </div>
        </>
      )}

      <CourseSheet
        selected={selected}
        onSelectCourse={(course) => setSelected((current) => (current ? { ...current, course } : current))}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      />
    </div>
  )
}
