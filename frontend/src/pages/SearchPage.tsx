
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, searchIssues } from '../api'
import type { SearchParams } from '../api'
import { IssueCard } from '../components/IssueCard'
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
  | { kind: 'loaded'; issues: Issue[] }

export function SearchPage({ onSelect, onUnauthorized }: SearchPageProps) {
  const [params, setParams] = useSearchParams()
  const [state, setState] = useState<LoadState>({ kind: 'loading' })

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
        const issues = await searchIssues(wanted)

        if (!ignore) {
          setState({ kind: 'loaded', issues })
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

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Search issues</h2>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
      >
        <label className="flex flex-col gap-1 text-sm">
          Search words
          <Input
            value={draftQ}
            onChange={(e) => setDraftQ(e.target.value)}
          />
        </label>

        <Button type="submit">Search</Button>

        <label className="flex flex-col gap-1 text-sm">
          Status
          <NativeSelect
            value={status}
            onChange={(e) => change({ status: e.target.value })}
          >
            <NativeSelectOption value="any">any</NativeSelectOption>
            <NativeSelectOption value="open">open</NativeSelectOption>
            <NativeSelectOption value="in-progress">in-progress</NativeSelectOption>
            <NativeSelectOption value="closed">closed</NativeSelectOption>
          </NativeSelect>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Priority
          <NativeSelect
            value={priority}
            onChange={(e) => change({ priority: e.target.value })}
          >
            <NativeSelectOption value="any">any</NativeSelectOption>
            <NativeSelectOption value="low">low</NativeSelectOption>
            <NativeSelectOption value="medium">medium</NativeSelectOption>
            <NativeSelectOption value="high">high</NativeSelectOption>
          </NativeSelect>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Sort
          <NativeSelect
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
      </form>

      {state.kind === 'loading' && (
        <div
          role="status"
          aria-label="Loading results"
          className="flex flex-col gap-3"
        >
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}

      {state.kind === 'error' && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {state.message}
        </p>
      )}

      {state.kind === 'loaded' && state.issues.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No issues match your search.
        </p>
      )}

      {state.kind === 'loaded' && state.issues.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {state.issues.map((issue) => (
            <li key={issue._id}>
              <IssueCard issue={issue} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => change({ page: String(page - 1) }, true)}
        >
          Previous
        </Button>

        <span className="text-sm">Page {page}</span>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={state.kind !== 'loaded' || state.issues.length < PAGE_SIZE}
          onClick={() => change({ page: String(page + 1) }, true)}
        >
          Next
        </Button>
      </div>
    </section>
  )
}
