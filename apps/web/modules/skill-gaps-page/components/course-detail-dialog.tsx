'use client'

import Image from 'next/image'
import { BookOpen, ExternalLink, Lightbulb } from 'lucide-react'
import type { Course } from '@angkop/shared'
import { useTranslations } from 'next-intl'
import { buttonVariants } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

export function CourseDetailDialog({
  course,
  skill,
  open,
  onOpenChange
}: {
  course: Course | null
  skill: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const translate = useTranslations('skillGaps.course')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {course ? (
          <>
            <DialogHeader title={course.title} description={course.provider} />

            {skill ? (
              <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-border p-3">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
                <p className="text-xs leading-relaxed text-foreground">
                  {translate.rich('suggestedBecause', {
                    skill,
                    emphasis: (chunks) => <span className="font-medium">{chunks}</span>
                  })}
                </p>
              </div>
            ) : null}

            <div className="overflow-hidden rounded-lg border border-border bg-muted">
              {course.thumbnail ? (
                <Image
                  src={course.thumbnail}
                  alt=""
                  width={480}
                  height={270}
                  className="aspect-video w-full object-cover"
                />
              ) : (
                <div className="flex aspect-video w-full items-center justify-center">
                  <BookOpen className="size-10 text-muted-foreground" />
                </div>
              )}
            </div>

            <p className="mt-4 line-clamp-6 text-sm leading-relaxed text-foreground">
              {course.description || translate('noDescription')}
            </p>

            <DialogFooter>
              <a
                href={course.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ size: 'default' }), 'w-full')}
              >
                {translate('openCourse')}
                <ExternalLink className="size-3.5" />
              </a>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
