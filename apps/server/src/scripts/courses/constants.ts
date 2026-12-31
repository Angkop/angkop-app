// Course catalogs synced nightly by `pnpm ingest:courses`. Each was checked against the project's
// Data Source Vetting Criteria (see CLAUDE.md): public, documented or explicitly licensed for reuse,
// robots.txt allows it, and only the fields needed for matching are stored.

// Microsoft Learn Catalog API: public, no key, free under the Microsoft API Terms of Use.
// https://learn.microsoft.com/training/support/catalog-api
// Microsoft announced this endpoint's deprecation from June 2026 in favour of the Learn Platform
// API (which needs Entra ID sign-in); it still answers, and stored courses are kept if it stops.
export const MICROSOFT_LEARN_CATALOG_URL =
  'https://learn.microsoft.com/api/catalog/?type=courses,learningPaths,modules&locale=en-us'
export const MICROSOFT_LEARN_PROVIDER = 'Microsoft Learn'
// ~5,500 items across courses, learning paths and modules.
export const MICROSOFT_LEARN_MIN_CATALOG_SIZE = 1000

// free-programming-books (EbookFoundation, CC BY 4.0): a community list of ~1,300 free
// programming and computer science courses, read from its English course list on GitHub.
export const FREE_PROGRAMMING_BOOKS_URL =
  'https://raw.githubusercontent.com/EbookFoundation/free-programming-books/main/courses/free-courses-en.md'
export const FREE_PROGRAMMING_BOOKS_PROVIDER = 'free-programming-books'
export const FREE_PROGRAMMING_BOOKS_MIN_CATALOG_SIZE = 300
// Its first section lists learning platforms' home pages, not courses.
export const FREE_PROGRAMMING_BOOKS_SKIPPED_SECTIONS = ['0 - MOOC', 'Index']

// OpenStax (Rice University): free, openly licensed textbooks for business, nursing, college
// success, science, math and more. Public CMS API used by openstax.org itself.
export const OPENSTAX_BOOKS_URL =
  'https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&fields=title,book_state,description,book_subjects,cover_url&limit=500'
export const OPENSTAX_PROVIDER = 'OpenStax'
// Hosts a stored thumbnail may come from. The web app has to allow each one (apps/web/next.config.ts).
export const OPENSTAX_IMAGE_HOST = 'assets.openstax.org'
export const MICROSOFT_LEARN_IMAGE_HOST = 'learn.microsoft.com'
export const OPENSTAX_MIN_CATALOG_SIZE = 20

// Open Textbook Library (University of Minnesota): ~2,000 open textbooks across every subject
// (business, accounting, nursing, education, communication, law, psychology...). Its license
// file (open.umn.edu/opentextbooks/license.xml) permits all usage with CC BY attribution, and its
// robots.txt asks for 120 seconds between requests, so it is read a few pages per night and a
// full pass takes a few weeks (or one `--full` run of ~7 hours).
export const OPEN_TEXTBOOK_LIBRARY_URL = 'https://open.umn.edu/opentextbooks/textbooks.json'
export const OPEN_TEXTBOOK_LIBRARY_PROVIDER = 'Open Textbook Library'
export const OPEN_TEXTBOOK_LIBRARY_PAGES_PER_RUN = 10
export const OPEN_TEXTBOOK_LIBRARY_PAGE_GAP_MS = 120_000

// Every catalog request gets this long before it counts as failed.
export const COURSE_FETCH_TIMEOUT_MS = 60_000

// Course descriptions are trimmed to this many characters before storing and embedding.
export const MAX_COURSE_DESCRIPTION_LENGTH = 1000

// Overlap guard. Long enough for a `--full` Open Textbook Library pass (~7 hours).
export const COURSES_LOCK_KEY = 'ingest:courses:lock'
export const COURSES_LOCK_TTL_SECONDS = 60 * 60 * 9

// Where a catalog read over several nights resumes, and when its current pass began.
export const COURSES_NEXT_PAGE_KEY_PREFIX = 'ingest:courses:next-page:'
export const COURSES_PASS_STARTED_KEY_PREFIX = 'ingest:courses:pass-started:'

// Stop a catalog after this many failures in a row: the ML service or database is down.
export const MAX_CONSECUTIVE_FAILURES = 5

// A paged catalog's finished pass may remove at most this share of its stored courses. More than that
// looks like a broken catalog rather than books that were really withdrawn.
export const MAX_REMOVED_SHARE_PER_PASS = 0.2

// Unchanged courses only get their lastSeenAt bumped, in batches of this many.
export const LAST_SEEN_BATCH_SIZE = 1000
