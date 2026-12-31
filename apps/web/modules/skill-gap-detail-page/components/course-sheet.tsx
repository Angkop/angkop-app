'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { BriefcaseBusiness, ExternalLink, Sparkles, Target } from 'lucide-react'
import type { Course } from '@angkop/shared'
import { Heading } from '@/components/common/typography'
import { buttonVariants } from '@/components/ui/button'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { FamiliarityMeter } from '@/modules/skill-gaps-page/components/familiarity-meter'
import type { SelectedCourse } from '../types'
import { CourseThumbnail } from './course-thumbnail'

function Reason({ icon: Icon, children }: { icon: typeof Target; children: ReactNode }) {
  return (
    <li className='flex items-start gap-3'>
      <span className='mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary'>
        <Icon className='size-3.5' />
      </span>
      <div className='min-w-0 flex-1 text-sm text-foreground'>{children}</div>
    </li>
  )
}

export function CourseSheet({
  selected,
  onSelectCourse,
  onOpenChange
}: {
  selected: SelectedCourse | null
  onSelectCourse: (course: Course) => void
  onOpenChange: (open: boolean) => void
}) {
  const gap = selected?.gap
  const course = selected?.course
  const otherCourses = gap && course ? gap.courses.filter((other) => other.url !== course.url) : []

  return (
    <Sheet open={Boolean(selected)} onOpenChange={onOpenChange}>
      <SheetContent className='sm:max-w-lg'>
        {gap && course ? (
          <>
            <SheetHeader className='pr-12'>
              <div className='min-w-0 space-y-0.5'>
                <SheetTitle className='line-clamp-2'>{course.title}</SheetTitle>
                <SheetDescription className='truncate'>{course.provider}</SheetDescription>
              </div>
            </SheetHeader>

            <SheetBody className='space-y-6'>
              <CourseThumbnail course={course} width={640} className='w-full rounded-lg' />

              <p className='text-sm leading-relaxed text-foreground'>
                {course.description || 'This catalog has no description for this course. Open it to see what it covers.'}
              </p>

              <section className='space-y-3'>
                <Heading as='h3'>Why this course</Heading>
                <ul className='space-y-3'>
                  <Reason icon={Target}>
                    It teaches <span className='font-medium'>{gap.skill}</span>, which your saved jobs ask for and your
                    profile doesn&apos;t list yet.
                  </Reason>
                  {gap.jobs.length > 0 ? (
                    <Reason icon={BriefcaseBusiness}>
                      <p>
                        Needed by {gap.jobs.length} saved {gap.jobs.length === 1 ? 'job' : 'jobs'}:
                      </p>
                      <ul className='mt-1.5 space-y-1'>
                        {gap.jobs.map((job) => (
                          <li key={job.id} className='truncate'>
                            <Link
                              href={`/matches/${job.id}`}
                              className='text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline'
                            >
                              {job.title} at {job.company}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </Reason>
                  ) : null}
                  <Reason icon={Sparkles}>
                    <p className='mb-1.5'>Your head start:</p>
                    <FamiliarityMeter gap={gap} />
                  </Reason>
                </ul>
              </section>

              {otherCourses.length > 0 ? (
                <section className='space-y-2'>
                  <Heading as='h3'>Other courses for {gap.skill}</Heading>
                  <ul className='flex flex-col gap-1'>
                    {otherCourses.map((other) => (
                      <li key={other.url}>
                        <button
                          type='button'
                          onClick={() => onSelectCourse(other)}
                          className='flex w-full cursor-pointer items-center gap-3 rounded-md p-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
                        >
                          <div className='min-w-0 flex-1'>
                            <p className='truncate text-sm text-foreground'>{other.title}</p>
                            <p className='truncate text-xs text-muted-foreground'>{other.provider}</p>
                          </div>
                          <CourseThumbnail course={other} width={96} className='w-16' />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </SheetBody>

            <SheetFooter>
              <a
                href={course.url}
                target='_blank'
                rel='noopener noreferrer'
                className={cn(buttonVariants({ size: 'default' }), 'w-full')}
              >
                Open Course
                <ExternalLink className='size-3.5' />
              </a>
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
