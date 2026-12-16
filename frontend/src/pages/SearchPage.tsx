import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Search, Sparkles, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, searchIssuesWithTotal } from '../api'
import type { SearchParams } from '../api'
import { IssueSummary } from '../components/IssueSummary'
import { useAuth } from '../auth/AuthContext'
import { can } from '../auth/permissions'
import { priorityOrAny, sortOrNewest, statusOrAny } from '../searchParams'
import type { Issue } from '../types'

export const PAGE_SIZE = 5

type SearchPageProps = {
  onSelect?: (id: string) => void
  onUnauthorized?: () => void
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; issues: Issue[]; totalCount: number | null }

const priorityBadge = {
  low: 'secondary',
  medium: 'outline',
  high: 'destructive',
} as const

const statusBadge = {
  open: 'default',
  'in-progress': 'outline',
  closed: 'secondary',
} as const

type SearchResultCardProps = {
  issue: Issue
  onSelect?: (id: string) => void
  canSummarize: boolean
}

// Display a compact issue card with collapsible AI controls.
function SearchResultCard({
  issue,
  onSelect,
  canSummarize,
}: SearchResultCardProps) {
  return (
    <article className="min-w-0">
      <Card className="border border-border shadow-sm transition-colors hover:border-primary/50">
        <CardContent className="flex min-w-0 flex-col gap-4">
          <h3 className="break-words text-base font-semibold leading-snug">
            {issue.title}
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusBadge[issue.status]}>
              {issue.status}
            </Badge>

            <Badge variant={priorityBadge[issue.priority]}>
              Priority: {issue.priority}
            </Badge>
          </div>

          <p className="break-words text-sm text-muted-foreground">
            Reported by {issue.author.fullName}
          </p>

          {/* Keep AI controls collapsed until the user opens them. */}
          {(canSummarize || issue.aiSummary) && (
            <details className="group rounded-lg border border-secondary/40 bg-accent">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg p-3 text-sm font-semibold text-accent-foreground [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2">
                  <Sparkles
                    className="h-4 w-4"
                    aria-hidden="true"
                  />
                  AI Summary
                </span>

                <ChevronDown
                  className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>

              <div className="border-t border-secondary/30 p-3">
                <IssueSummary key={issue._id} issue={issue} />
              </div>
            </details>
          )}

          {onSelect && (
            <div className="border-t pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSelect(issue._id)}
              >
                View
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </article>
  )
}

export function SearchPage({ onSelect, onUnauthorized }: SearchPageProps) {
  const [params, setParams] = useSearchParams()
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const auth = useAuth()

  const canSummarize =
    auth.status === 'signed-in' &&
    can(auth.user.role, 'issue:summarize')

  // Read the search filters directly from the URL.
  const q = params.get('q') ?? ''
  const status = statusOrAny(params.get('status'))
  const priority = priorityOrAny(params.get('priority'))
  const sort = sortOrNewest(params.get('sort'))
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1)

  const [draftQ, setDraftQ] = useState(q)

  useEffect(() => {
    setDraftQ(q)
  }, [q])

  // Load issues whenever the search filters change.
  useEffect(() => {
    let ignore = false
    setState({ kind: 'loading' })

    const wanted: SearchParams = {
      q: q || undefined,
      status: status === 'any' ? undefined : status,
      priority: priority === 'any' ? undefined : priority,
      sort,
      page,
      limit: PAGE_SIZE,
    }

    const load = async () => {
      try {
        const { issues, totalCount } = await searchIssuesWithTotal(wanted)

        if (!ignore) {
          setState({ kind: 'loaded', issues, totalCount })
        }
      } catch (err) {
        if (ignore) return

        if (err instanceof ApiError && err.status === 401 && onUnauthorized) {
          onUnauthorized()
          return
        }

        setState({
          kind: 'error',
          message:
            err instanceof ApiError ? err.message : 'Could not reach the server',
        })
      }
    }

    load()

    return () => {
      ignore = true
    }
  }, [q, status, priority, sort, page, onUnauthorized])

  // Update the URL and return to page 1 when a filter changes.
  function change(changes: Record<string, string>, keepPage = false) {
    const next = new URLSearchParams(params)

    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value === 'any') {
        next.delete(key)
      } else {
        next.set(key, value)
      }
    }

    if (!keepPage) {
      next.delete('page')
    }

    setParams(next)
  }

  // Search only when the user submits the search box.
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    change({ q: draftQ.trim() })
  }

  // Calculate the total number of pages.
  const total = state.kind === 'loaded' ? state.totalCount : null

  const totalPages =
    total === null ? null : Math.max(1, Math.ceil(total / PAGE_SIZE))

  // Calculate which results are currently being displayed.
  const resultCount = state.kind === 'loaded' ? state.issues.length : 0
  const firstResult = resultCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const lastResult = resultCount === 0 ? 0 : firstResult + resultCount - 1

  // Limit the number of page buttons on smaller screens.
  const firstPageButton =
    totalPages === null
      ? 1
      : Math.max(1, Math.min(page - 2, totalPages - 4))

  const pageNumbers =
    totalPages === null
      ? []
      : Array.from(
        { length: Math.min(5, totalPages) },
        (_, index) => firstPageButton + index,
      )

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <div>
        <h2 className="text-2xl font-semibold text-primary">
          Search issues
        </h2>

        <p className="mt-1 text-sm text-muted-foreground">
          Find and filter issues in your workspace.
        </p>
      </div>

      {/* Keep the search controls together in one panel. */}
      <form
        onSubmit={handleSubmit}
        className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
            Search words

            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />

              <Input
                value={draftQ}
                onChange={(e) => setDraftQ(e.target.value)}
                placeholder="Search issues..."
                className="pl-9"
              />
            </div>
          </label>

          <Button type="submit">
            Search
          </Button>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex min-w-0 flex-col gap-2 text-sm">
            Status

            <NativeSelect
              className="w-full"
              value={status}
              onChange={(e) => change({ status: e.target.value })}
            >
              <NativeSelectOption value="any">any</NativeSelectOption>
              <NativeSelectOption value="open">open</NativeSelectOption>
              <NativeSelectOption value="in-progress">
                in-progress
              </NativeSelectOption>
              <NativeSelectOption value="closed">closed</NativeSelectOption>
            </NativeSelect>
          </label>

          <label className="flex min-w-0 flex-col gap-2 text-sm">
            Priority

            <NativeSelect
              className="w-full"
              value={priority}
              onChange={(e) => change({ priority: e.target.value })}
            >
              <NativeSelectOption value="any">any</NativeSelectOption>
              <NativeSelectOption value="low">low</NativeSelectOption>
              <NativeSelectOption value="medium">medium</NativeSelectOption>
              <NativeSelectOption value="high">high</NativeSelectOption>
            </NativeSelect>
          </label>

          <label className="flex min-w-0 flex-col gap-2 text-sm">
            Sort

            <NativeSelect
              className="w-full"
              value={sort}
              onChange={(e) => change({ sort: e.target.value })}
            >
              <NativeSelectOption value="-createdOn">
                newest first
              </NativeSelectOption>

              <NativeSelectOption value="createdOn">
                oldest first
              </NativeSelectOption>
            </NativeSelect>
          </label>
        </div>
      </form>

      {/* Display the result count. */}
      <div className="border-b border-border pb-3">
        <p className="text-xl font-semibold text-primary">
          Search Results
        </p>

        {state.kind === 'loaded' && (
          <p
            className="mt-1 text-sm text-muted-foreground"
            aria-live="polite"
          >
            {total !== null
              ? resultCount === 0
                ? `Showing 0 of ${total} issues`
                : `Showing ${firstResult}–${lastResult} of ${total} issues`
              : `${resultCount} ${resultCount === 1 ? 'issue' : 'issues'} on this page`}
          </p>
        )}
      </div>

      {/* Show placeholders while results are loading. */}
      {state.kind === 'loading' && (
        <div
          role="status"
          aria-label="Loading results"
          className="grid gap-4 sm:grid-cols-2"
        >
          {Array.from({ length: PAGE_SIZE }, (_, index) => (
            <Skeleton
              key={index}
              className="h-48 w-full rounded-xl"
            />
          ))}
        </div>
      )}

      {/* Display an error if the search fails. */}
      {state.kind === 'error' && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {state.message}
        </p>
      )}

      {/* Show a message when no matching issues are found. */}
      {state.kind === 'loaded' && state.issues.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center">
          <Search
            className="h-8 w-8 text-muted-foreground"
            aria-hidden="true"
          />

          <p className="font-medium">
            No issues match your search.
          </p>

          <p className="text-sm text-muted-foreground">
            Try a different keyword or change your filters.
          </p>
        </div>
      )}

      {/* Display compact search results in two columns. */}
      {state.kind === 'loaded' && state.issues.length > 0 && (
        <ul className="grid min-w-0 grid-cols-1 items-start gap-4 sm:grid-cols-2">
          {state.issues.map((issue) => (
            <li key={issue._id} className="min-w-0">
              <SearchResultCard
                issue={issue}
                onSelect={onSelect}
                canSummarize={canSummarize}
              />
            </li>
          ))}
        </ul>
      )}

      {/* Pagination controls. */}
      <div className="flex flex-col items-center gap-3 border-t border-border pt-4">
        <span className="text-sm text-muted-foreground">
          Page {page}{totalPages !== null ? ` of ${totalPages}` : ''}
        </span>

        <div
          role="group"
          aria-label="Search pagination"
          className="flex flex-wrap items-center justify-center gap-2"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => change({ page: String(page - 1) }, true)}
          >
            Previous
          </Button>

          {/* Highlight the currently selected page. */}
          {pageNumbers.map((pageNumber) => (
            <Button
              key={pageNumber}
              type="button"
              variant={page === pageNumber ? 'default' : 'outline'}
              size="sm"
              aria-label={`Go to page ${pageNumber}`}
              aria-current={page === pageNumber ? 'page' : undefined}
              className="min-w-8"
              onClick={() => change({ page: String(pageNumber) }, true)}
            >
              {pageNumber}
            </Button>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={
              state.kind !== 'loaded' ||
              (totalPages !== null
                ? page >= totalPages
                : state.issues.length < PAGE_SIZE)
            }
            onClick={() => change({ page: String(page + 1) }, true)}
          >
            Next
          </Button>
        </div>
      </div>
    </section>
  )
}