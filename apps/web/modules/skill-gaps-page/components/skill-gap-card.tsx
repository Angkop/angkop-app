import { Check, ChevronRight } from 'lucide-react'
import type { Course, SkillGap, SkillGapExplanation as SkillGapExplanationData } from '@angkop/shared'
import { Heading } from '@/components/common/typography'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { CourseThumbnail } from './course-thumbnail'
import { DemandMeter } from './demand-meter'
import { FamiliarityMeter } from './familiarity-meter'
import { SkillGapExplanation } from './skill-gap-explanation'

// The first course is the closest match, so it gets the room; the rest fold away.
function FeaturedCourse({ course, onSelect }: { course: Course; onSelect: () => void }) {
  return (
    <button
      type='button'
      onClick={onSelect}
      className='group flex w-full cursor-pointer items-center gap-4 rounded-lg border border-border bg-card p-2.5 text-left transition-colors hover:border-foreground/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
    >
      <CourseThumbnail course={course} width={160} className='w-28 sm:w-36' />
      <div className='min-w-0 flex-1 space-y-1'>
        <p className='text-2xs font-semibold tracking-wide text-primary uppercase'>Top pick</p>
        <p className='line-clamp-2 text-sm font-medium text-foreground'>{course.title}</p>
        <p className='truncate text-xs text-muted-foreground'>{course.provider}</p>
      </div>
      <ChevronRight className='size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5' />
    </button>
  )
}

function CourseRow({ course, onSelect }: { course: Course; onSelect: () => void }) {
  return (
    <button
      type='button'
      onClick={onSelect}
      className='flex w-full cursor-pointer items-center gap-3 rounded-md p-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
    >
      <CourseThumbnail course={course} width={96} className='w-16' iconClassName='size-4' />
      <div className='min-w-0 flex-1'>
        <p className='truncate text-sm text-foreground'>{course.title}</p>
        <p className='truncate text-xs text-muted-foreground'>{course.provider}</p>
      </div>
      <ChevronRight className='size-4 shrink-0 text-muted-foreground' />
    </button>
  )
}

export function SkillGapCard({
  gap,
  rank,
  savedJobCount,
  isAdding,
  explanation,
  isExplaining,
  onSelectCourse,
  onAddToProfile,
  onExplain
}: {
  gap: SkillGap
  rank: number
  savedJobCount: number
  isAdding: boolean
  explanation: SkillGapExplanationData | undefined
  isExplaining: boolean
  onSelectCourse: (course: Course) => void
  onAddToProfile: () => void
  onExplain: () => void
}) {
  const [featured, ...others] = gap.courses

  return (
    <article className='overflow-hidden rounded-lg border border-border bg-card'>
      <div className='flex flex-col gap-4 p-4 sm:p-5'>
        <div className='flex items-start justify-between gap-3'>
          <div className='flex min-w-0 items-baseline gap-3'>
            <span className='font-display text-sm font-medium text-muted-foreground tabular-nums'>
              {String(rank).padStart(2, '0')}
            </span>
            <Heading as='h2' variant='title' className='min-w-0'>
              Add {gap.skill}
            </Heading>
          </div>
          <Button
            variant='ghost'
            size='sm'
            isLoading={isAdding}
            onClick={onAddToProfile}
            aria-label={`Add ${gap.skill} to your profile`}
            className='shrink-0'
          >
            <Check className='size-3.5' />
            Add to Profile
          </Button>
        </div>

        <div className='grid gap-4 sm:grid-cols-2'>
          <DemandMeter jobs={gap.jobs} savedJobCount={savedJobCount} />
          <FamiliarityMeter gap={gap} />
        </div>

        <SkillGapExplanation
          skill={gap.skill}
          explanation={explanation}
          isGenerating={isExplaining}
          onExplain={onExplain}
        />
      </div>

      {featured ? (
        <div className='border-t border-border bg-muted/30 px-4 pt-3 pb-1 sm:px-5'>
          <FeaturedCourse course={featured} onSelect={() => onSelectCourse(featured)} />
          {others.length > 0 ? (
            <Accordion type='single' collapsible>
              <AccordionItem value='more'>
                <AccordionTrigger className='text-xs font-medium text-muted-foreground'>
                  {others.length} more {others.length === 1 ? 'course' : 'courses'} for {gap.skill}
                </AccordionTrigger>
                <AccordionContent className='flex flex-col gap-1'>
                  {others.map((course) => (
                    <CourseRow key={course.url} course={course} onSelect={() => onSelectCourse(course)} />
                  ))}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          ) : (
            <div className='h-2' />
          )}
        </div>
      ) : null}
    </article>
  )
}
