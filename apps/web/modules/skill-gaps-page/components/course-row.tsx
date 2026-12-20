import Image from 'next/image'
import { BookOpen, ChevronRight } from 'lucide-react'
import type { Course } from '@angkop/shared'

export function CourseRow({ course, onSelect }: { course: Course; onSelect: (course: Course) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(course)}
      className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-border p-2.5 text-left transition-colors hover:border-foreground/20 hover:bg-muted/40"
    >
      <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
        {course.thumbnail ? (
          <Image src={course.thumbnail} alt="" width={56} height={56} className="size-14 object-cover" />
        ) : (
          <BookOpen className="size-5 text-muted-foreground" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{course.title}</p>
        <p className="truncate text-xs text-muted-foreground">{course.provider}</p>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  )
}
