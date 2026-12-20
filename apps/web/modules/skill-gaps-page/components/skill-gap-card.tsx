import { GraduationCap } from 'lucide-react'
import type { Course, SkillGap } from '@angkop/shared'
import { CourseRow } from './course-row'

export function SkillGapCard({
  gap,
  onSelectCourse
}: {
  gap: SkillGap
  onSelectCourse: (course: Course, skill: string) => void
}) {
  const { skill, courses } = gap

  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex items-center gap-2">
        <GraduationCap className="size-4 shrink-0 text-primary" />
        <p className="font-display text-sm font-medium text-foreground">Add {skill}</p>
      </div>
      {courses.length > 0 ? (
        <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
          {courses.map((course) => (
            <CourseRow key={course.url} course={course} onSelect={(selected) => onSelectCourse(selected, skill)} />
          ))}
        </div>
      ) : null}
    </div>
  )
}
