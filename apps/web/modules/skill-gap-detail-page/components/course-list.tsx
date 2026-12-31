import type { Course } from '@angkop/shared'
import { CourseThumbnail } from './course-thumbnail'

// The server returns the closest match first, so the first course is the top pick.
export function CourseList({ courses, onSelect }: { courses: Course[]; onSelect: (course: Course) => void }) {
  if (courses.length === 0) {
    return <p className='text-sm text-muted-foreground'>No course found for this skill yet. Check back after the next catalog update.</p>
  }

  return (
    <ul className='divide-y divide-border border-y border-border'>
      {courses.map((course, index) => (
        <li key={course.url}>
          <button
            type='button'
            onClick={() => onSelect(course)}
            className='group flex w-full cursor-pointer items-start gap-4 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
          >
            <span className='min-w-0 flex-1 space-y-1'>
              {index === 0 ? <span className='block text-xs font-medium text-primary'>Top pick</span> : null}
              <span className='line-clamp-2 text-sm font-medium text-foreground underline-offset-2 group-hover:underline'>
                {course.title}
              </span>
              <span className='block truncate text-xs text-muted-foreground'>{course.provider}</span>
              {course.description ? (
                <span className='line-clamp-2 text-sm text-muted-foreground'>{course.description}</span>
              ) : null}
            </span>
            {/* On the right, so titles stay lined up when a course has no image. */}
            <CourseThumbnail course={course} width={128} className='w-24 sm:w-32' />
          </button>
        </li>
      ))}
    </ul>
  )
}
