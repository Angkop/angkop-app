export type CatalogCourse = {
  // The catalog this came from; together with externalId it identifies the row.
  provider: string
  externalId: string
  title: string
  description: string | null
  // Always an https link the user can open.
  url: string
  // Null unless the image host is one the web app may load (apps/web/next.config.ts).
  thumbnail: string | null
  sourceUpdatedAt: string | null
}

// A catalog read whole in one go each run. Courses it no longer lists are soft-deleted, unless it
// came back with fewer than `minCatalogSize` (looks broken rather than genuinely small).
export type FullCatalogSource = {
  kind: 'full'
  provider: string
  minCatalogSize: number
  fetch: () => Promise<CatalogCourse[]>
}

// A catalog read a few pages per run, resuming where the last run stopped. Courses not seen during
// a whole pass are soft-deleted when the pass ends.
export type PagedCatalogSource = {
  kind: 'paged'
  provider: string
  pagesPerRun: number
  pageGapMs: number
  // Pages are numbered from 1.
  fetchPage: (page: number) => Promise<{ courses: CatalogCourse[]; totalPages: number }>
}

export type CourseSource = FullCatalogSource | PagedCatalogSource
