'use client'

import { useMemo, useState } from 'react'
import { ExternalLink, SearchX } from 'lucide-react'
import { JOB_SITES } from '@angkop/shared'
import { EmptyState } from '@/components/common/empty-state'
import { Heading } from '@/components/common/typography'
import { InstallExtensionLink } from '@/components/install-extension-link'
import { PageHeader } from '@/components/page-header'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// The list ships with the app (no query), so it is filtered here instead of on the server.
export function JobSitesPage() {
  const [search, setSearch] = useState('')

  const sites = useMemo(() => {
    const term = search.trim().toLowerCase()
    return JOB_SITES.map((site) => ({
      ...site,
      companies: site.companies.filter(
        (company) => !company.hasNoBoardPage && company.name.toLowerCase().includes(term)
      )
    })).filter((site) => site.companies.length > 0)
  }, [search])

  return (
    <div>
      <PageHeader
        title="Job Sites"
        description="Prefer to look outside Angkop? Our browser extension works on these four sites. Each one hosts job pages for many companies, so pick a company to see its openings."
      />

      <div className="rounded-lg border border-border bg-accent p-4 text-sm text-accent-foreground">
        <p>
          With the Angkop extension on and your account signed in, open any single job on these sites to see your match
          score and save it to your Applications. These companies have hired in the Philippines, but some also list jobs
          elsewhere, so check the location.
        </p>
        <div className="mt-4 hidden flex-wrap items-center gap-x-4 gap-y-2 md:flex">
          <InstallExtensionLink variant="default" />
          <p>After installing, refresh this page once to connect the extension to your account.</p>
        </div>
        <p className="mt-3 md:hidden">To install the extension, open Angkop in Chrome on a computer.</p>
      </div>

      <div className="mt-6 max-w-sm space-y-1.5">
        <Label htmlFor="job-sites-search">Find a company</Label>
        <Input
          id="job-sites-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Company name"
        />
      </div>

      {sites.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No company with that name"
          description="Only companies on our list are shown here. The extension still works on any other company's jobs on these four sites."
          className="mt-6"
        />
      ) : (
        <div className="mt-6 flex flex-col gap-8">
          {sites.map((site) => (
            <section key={site.name} aria-label={site.name}>
              <div className="flex flex-wrap items-baseline gap-x-3 border-b border-border pb-2">
                <Heading as="h2" variant="title">
                  {site.name}
                </Heading>
                <p className="text-xs text-muted-foreground">
                  {new URL(site.boardBaseUrl).host} · {site.companies.length}{' '}
                  {site.companies.length === 1 ? 'company' : 'companies'}
                </p>
              </div>
              <ul className="mt-2 grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
                {site.companies.map((company) => (
                  <li key={company.slug}>
                    <a
                      href={`${site.boardBaseUrl}${company.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-h-11 items-center justify-between gap-3 rounded-md px-2 text-sm text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="min-w-0 break-words">{company.name}</span>
                      <ExternalLink
                        className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary"
                        aria-hidden="true"
                      />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
