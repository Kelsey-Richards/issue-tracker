import { useState } from 'react'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import type { Issue, Status, StatusFilter } from '../types'
import { IssueCard } from './IssueCard'

type IssueListProps = {
  issues: Issue[]
  onSelect?: (id: string) => void
  onStatusChange?: (id: string, status: Status) => void
  onDelete?: (id: string) => void
  actionError?: {
    issueId: string
    message: string
  } | null
}

const filters: StatusFilter[] = ['all', 'open', 'in-progress', 'closed']

// Check that the selected filter is one of our allowed statuses.
function isStatusFilter(value: string): value is StatusFilter {
  return filters.some((f) => f === value)
}

export function IssueList({
  issues,
  onSelect,
  onStatusChange,
  onDelete,
  actionError,
}: IssueListProps) {
  const [filter, setFilter] = useState<StatusFilter>('all')

  function handleFilterChange(e: React.ChangeEvent<HTMLSelectElement>) {
    if (isStatusFilter(e.target.value)) {
      setFilter(e.target.value)
    }
  }

  const shown = filter === 'all' ? issues : issues.filter((i) => i.status === filter)

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div>
          <h2 className="text-xl font-semibold text-primary">
            Issue Workspace
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Showing {shown.length} of {issues.length} issues
          </p>
        </div>

        <label className="flex flex-wrap items-center gap-2 text-sm">
          Filter by status
          <NativeSelect value={filter} onChange={handleFilterChange}>
            {filters.map((f) => (
              <NativeSelectOption key={f} value={f}>
                {f}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No issues to show.
        </p>
      ) : (
        <ul className="grid min-w-0 grid-cols-1 items-start gap-4 sm:grid-cols-2">
          {shown.map((issue) => (
            <li key={issue._id} className="min-w-0">
              <IssueCard
                issue={issue}
                onSelect={onSelect}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
                actionError={
                  actionError?.issueId === issue._id
                    ? actionError.message
                    : undefined
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}