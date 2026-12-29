const LINK_CLASS_NAME = 'underline underline-offset-2 hover:text-foreground'

// Credits every catalog the courses come from, as their licenses ask.
export function CourseSourcesNote() {
  return (
    <p className='border-t border-border pt-4 text-xs text-muted-foreground'>
      Courses and free textbooks from Microsoft Learn,{' '}
      <a
        href='https://github.com/EbookFoundation/free-programming-books'
        target='_blank'
        rel='noopener noreferrer'
        className={LINK_CLASS_NAME}
      >
        free-programming-books
      </a>{' '}
      (CC BY 4.0), OpenStax,{' '}
      <a href='https://open.umn.edu/opentextbooks' target='_blank' rel='noopener noreferrer' className={LINK_CLASS_NAME}>
        Open Textbook Library
      </a>{' '}
      (CC BY) and YouTube. When none of them covers a skill, the course may come from another site such as Coursera or
      Udemy, which can charge a fee.
    </p>
  )
}
