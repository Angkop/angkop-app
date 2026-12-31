import type { SkillGapJobSummary, SkillGapSort } from '@angkop/shared'
import { FilterSelect } from '@/components/common/filter-select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SORT_OPTIONS, isSkillGapSort } from '../constants'

export function SkillGapsToolbar({
  jobs,
  jobId,
  sort,
  onJobIdChange,
  onSortChange
}: {
  jobs: SkillGapJobSummary[]
  jobId: string | null
  sort: SkillGapSort
  onJobIdChange: (jobId: string | null) => void
  onSortChange: (sort: SkillGapSort) => void
}) {
  const jobOptions = jobs.map((job) => ({
    value: job.id,
    label: job.title,
    description: `${job.company} · ${job.gapCount} ${job.gapCount === 1 ? 'skill' : 'skills'} to add`
  }))

  return (
    <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
      {/* With one saved job there is nothing to narrow down to. */}
      {jobs.length > 1 || jobId ? (
        <FilterSelect
          label='Saved Job'
          options={jobOptions}
          value={jobId ? [jobId] : []}
          onValueChange={(next) => onJobIdChange(next[0] ?? null)}
          multiple={false}
          searchPlaceholder='Search saved jobs'
          emptyMessage='No saved job matches this search. Try a different word.'
          disabled={jobs.length === 0}
        />
      ) : null}
      <Tabs
        value={sort}
        onValueChange={(next) => {
          if (isSkillGapSort(next)) onSortChange(next)
        }}
      >
        <TabsList aria-label='Sort skills'>
          {SORT_OPTIONS.map((option) => (
            <TabsTrigger key={option.value} value={option.value}>
              {option.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  )
}
