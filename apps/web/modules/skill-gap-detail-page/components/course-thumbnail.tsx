import Image from 'next/image'
import type { Course } from '@angkop/shared'
import { cn } from '@/lib/utils'

const VIDEO_THUMBNAIL_PREFIX = 'https://i.ytimg.com/'

// A course's image at 16:9, or nothing when its catalog has none. Video stills fill the frame;
// badges and book covers come in other shapes, so they are shown whole.
export function CourseThumbnail({ course, width, className }: { course: Course; width: number; className?: string }) {
  if (!course.thumbnail) return null
  const isVideo = course.thumbnail.startsWith(VIDEO_THUMBNAIL_PREFIX)

  return (
    <span className={cn('block aspect-video shrink-0 overflow-hidden rounded-md bg-muted', className)}>
      <Image
        src={course.thumbnail}
        alt=''
        width={width}
        height={Math.round((width * 9) / 16)}
        className={cn('size-full', isVideo ? 'object-cover' : 'object-contain p-1.5')}
      />
    </span>
  )
}
