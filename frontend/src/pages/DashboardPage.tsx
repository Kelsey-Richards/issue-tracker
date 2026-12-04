import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, searchIssues } from '../api'
import type { Issue } from '../types'

type DashboardPageProps = {
  onUnauthorized?: () => void
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; issues: Issue[] }

export function DashboardPage({ onUnauthorized }: DashboardPageProps) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })

  // Load up to 50 issues for the dashboard.
  useEffect(() => {
    let ignore = false
    setState({ kind: 'loading' })

    const load = async () => {
      try {
        const issues = await searchIssues({ limit: 50 })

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
  }, [onUnauthorized])

  const issues = state.kind === 'loaded' ? state.issues : []

  // Count issues by their status.
  const openCount = issues.filter((i) => i.status === 'open').length
  const inProgressCount = issues.filter((i) => i.status === 'in-progress').length
  const closedCount = issues.filter((i) => i.status === 'closed').length

  // Count issues by their priority.
  const highCount = issues.filter((i) => i.priority === 'high').length
  const mediumCount = issues.filter((i) => i.priority === 'medium').length
  const lowCount = issues.filter((i) => i.priority === 'low').length

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Dashboard</h2>

      {state.kind === 'loading' && (
        <div
          role="status"
          aria-label="Loading issues"
          className="flex flex-col gap-3"
        >
          <p className="text-sm text-muted-foreground">
            Loading issues...
          </p>
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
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

      {state.kind === 'loaded' && issues.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No issues yet.
        </p>
      )}

      {state.kind === 'loaded' && issues.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">
            Counted from {issues.length} issues.
          </p>

          {issues.length === 50 && (
            <p className="text-sm text-muted-foreground">
              There may be more than 50 issues.
            </p>
          )}

          {/* Each count links to the matching search filter. */}
          <ul
            aria-label="Issues by status"
            className="grid gap-4 md:grid-cols-3"
          >
            <li>
              <Link
                to="/search?status=open"
                className="block rounded-md border p-4 text-sm hover:bg-muted"
              >
                Open: {openCount}
              </Link>
            </li>

            <li>
              <Link
                to="/search?status=in-progress"
                className="block rounded-md border p-4 text-sm hover:bg-muted"
              >
                In progress: {inProgressCount}
              </Link>
            </li>

            <li>
              <Link
                to="/search?status=closed"
                className="block rounded-md border p-4 text-sm hover:bg-muted"
              >
                Closed: {closedCount}
              </Link>
            </li>
          </ul>

          <ul
            aria-label="Issues by priority"
            className="grid gap-4 md:grid-cols-3"
          >
            <li>
              <Link
                to="/search?priority=high"
                className="block rounded-md border p-4 text-sm hover:bg-muted"
              >
                High priority: {highCount}
              </Link>
            </li>

            <li>
              <Link
                to="/search?priority=medium"
                className="block rounded-md border p-4 text-sm hover:bg-muted"
              >
                Medium priority: {mediumCount}
              </Link>
            </li>

            <li>
              <Link
                to="/search?priority=low"
                className="block rounded-md border p-4 text-sm hover:bg-muted"
              >
                Low priority: {lowCount}
              </Link>
            </li>
          </ul>
        </>
      )}
    </section>
  )
}
