import { useEffect, useState } from 'react'
import { ApiError, listBoardIssues, setStatus } from '../api'
import { IssueCard } from '../components/IssueCard'
import { notify } from '../lib/notify'
import type { Issue, Status } from '../types'
import { useExpiredSession } from '@/auth/useExpiredSession'
import { ErrorAlert } from '../components/ErrorAlert'

type Loadstate =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; issues: Issue[] }

type IssueBoardPageProps = {
  onSelect?: (id: string) => void
  canChangeStatus?: boolean
}

function messageFor(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Could not reach the server'
}

const alertClass = 'rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive'

export function BoardPage({ onSelect, canChangeStatus = false }: IssueBoardPageProps) {
  const handleExpired = useExpiredSession()
  const [state, setState] = useState<Loadstate>({ kind: 'loading' })
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false

    const load = async () => {
      try {
        const issues = await listBoardIssues()

        if (!ignore) {
          setState({ kind: 'loaded', issues })
        }
      } catch (err) {
        if (ignore) return

        if (err instanceof ApiError && err.status === 401) {
          void handleExpired()
          return
        }

        setState({
          kind: 'error',
          message: messageFor(err),
        })
      }
    }

    load()

    return () => {
      ignore = true
    }
  }, [handleExpired])

  function replaceIssues(change: (issues: Issue[]) => Issue[]) {
    setState((current) => current.kind === 'loaded' ? { kind: 'loaded', issues: change(current.issues) } : current)
  }

  async function handleStatusChange(id: string, status: Status) {
    setActionError(null)

    try {
      const updated = await setStatus(id, status)

      replaceIssues((issues) =>
        issues.map((issue) =>
          issue._id === id ? updated : issue,
        ),
      )

      notify('Status updated')
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void handleExpired()
        return
      }

      setActionError(messageFor(err))
    }
  }

  if (state.kind === 'loading') {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading issues…
      </p>
    )
  }

  if (state.kind === 'error') {
    return (
      <p role="alert" className={alertClass}>
        {state.message}
      </p>
    )
  }

  const openIssues = state.issues.filter(
    (issue) => issue.status === 'open',
  )

  const inProgressIssues = state.issues.filter(
    (issue) => issue.status === 'in-progress',
  )

  const closedIssues = state.issues.filter(
    (issue) => issue.status === 'closed',
  )

  return (
    <div className="flex flex-col gap-6">

      <h2 className="text-2xl font-bold">Board</h2>

      {actionError && (
        <ErrorAlert message={actionError} />
      )}

      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-3">

        <section
          aria-labelledby="open-heading"
          className="flex flex-col gap-3"
        >
          <h3 id="open-heading" className="text-lg font-semibold">
            Open
          </h3>

          <p className="text-sm text-muted-foreground">
            {openIssues.length}{' '}
            {openIssues.length === 1 ? 'issue' : 'issues'}
          </p>

          {openIssues.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing here.
            </p>
          ) : (
            openIssues.map((issue) => (
              <IssueCard
                key={issue._id}
                issue={issue}
                onSelect={onSelect}
                onStatusChange={
                  canChangeStatus ? handleStatusChange : undefined
                }
              />
            ))
          )}
        </section>

        <section
          aria-labelledby="progress-heading"
          className="flex flex-col gap-3"
        >
          <h3 id="progress-heading" className="text-lg font-semibold">
            In progress
          </h3>

          <p className="text-sm text-muted-foreground">
            {inProgressIssues.length}{' '}
            {inProgressIssues.length === 1 ? 'issue' : 'issues'}
          </p>

          {inProgressIssues.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing here.
            </p>
          ) : (
            inProgressIssues.map((issue) => (
              <IssueCard
                key={issue._id}
                issue={issue}
                onSelect={onSelect}
                onStatusChange={
                  canChangeStatus ? handleStatusChange : undefined
                }
              />
            ))
          )}
        </section>

        <section
          aria-labelledby="closed-heading"
          className="flex flex-col gap-3"
        >
          <h3 id="closed-heading" className="text-lg font-semibold">
            Closed
          </h3>

          <p className="text-sm text-muted-foreground">
            {closedIssues.length}{' '}
            {closedIssues.length === 1 ? 'issue' : 'issues'}
          </p>

          {closedIssues.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing here.
            </p>
          ) : (
            closedIssues.map((issue) => (
              <IssueCard
                key={issue._id}
                issue={issue}
                onSelect={onSelect}
                onStatusChange={
                  canChangeStatus ? handleStatusChange : undefined
                }
              />
            ))
          )}
        </section>

      </div>
    </div>
  )
}