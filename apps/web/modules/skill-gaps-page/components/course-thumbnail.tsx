import Image from 'next/image'
import { BookOpen } from 'lucide-react'
import type { Course } from '@angkop/shared'
import { cn } from '@/lib/utils'

// A course's cover at 16:9, or a book icon on a muted tile when the catalog has no image.
export function CourseThumbnail({
  course,
  width,
  className,
  iconClassName = 'size-5'
}: {
  course: Course
  width: number
  className?: string
  iconClassName?: string
}) {
  return (
    <div className={cn('flex aspect-video shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted', className)}>
      {course.thumbnail ? (
        <Image
          src={course.thumbnail}
          alt=''
          width={width}
          height={Math.round((width * 9) / 16)}
          className='size-full object-cover'
        />
      ) : (
        <BookOpen className={cn('text-muted-foreground', iconClassName)} />
      )}
    </div>
  )
}
