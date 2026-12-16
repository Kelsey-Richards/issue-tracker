import { useEffect, useState } from 'react'
import { Plus, Minus, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  ApiError,
  createIssue,
  deleteIssue,
  searchIssues,
  searchIssuesWithTotal,
  setStatus,
} from '../api'
import type { IssueDraft } from '../api'
import { AddIssueForm } from '../components/AddIssueForm'
import { IssueList } from '../components/IssueList'
import { notify } from '../lib/notify'
import type { Issue, Status } from '../types'

// Track whether issues are loading, failed, or loaded successfully.
type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; issues: Issue[] }

// Remember which issue caused an error.
type ActionError = {
  issueId: string
  message: string
}

// The backend returns 20 issues per page by default.
const ISSUE_BATCH_SIZE = 20

// Use the same styling for all error messages.
const alertClass =
  'rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive'

// Get a friendly error message from the API.
function messageFor(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Could not reach the server'
}

// These props control what the signed-in user is allowed to do.
type IssueListPageProps = {
  onSelect?: (id: string) => void
  onUnauthorized?: () => void
  canCreate?: boolean
  canChangeStatus?: boolean
  canDelete?: boolean
}

export function IssueListPage({
  onSelect,
  onUnauthorized,
  canCreate = true,
  canChangeStatus = true,
  canDelete = true,
}: IssueListPageProps) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [actionError, setActionError] = useState<ActionError | null>(null)

  // Keep the Add issue form collapsed on mobile by default.
  const [showAddForm, setShowAddForm] = useState(false)

  // Load all issues, including issues beyond the first 20.
  useEffect(() => {
    let ignore = false

    const load = async () => {
      try {
        const first = await searchIssuesWithTotal({})
        const issues = [...first.issues]

        // Load additional pages when more issues exist.
        if (first.totalCount !== null) {
          const totalPages = Math.ceil(
            first.totalCount / ISSUE_BATCH_SIZE,
          )

          for (let page = 2; page <= totalPages; page++) {
            if (ignore) return

            const additionalIssues = await searchIssues({
              page,
              limit: ISSUE_BATCH_SIZE,
            })

            issues.push(...additionalIssues)
          }
        }

        // Avoid displaying duplicate issue IDs.
        const uniqueIssues = Array.from(
          new Map(issues.map((issue) => [issue._id, issue])).values(),
        )

        if (!ignore) {
          setState({ kind: 'loaded', issues: uniqueIssues })
        }
      } catch (err) {
        if (ignore) return

        // Send users back to sign-in if their session expired.
        if (err instanceof ApiError && err.status === 401 && onUnauthorized) {
          onUnauthorized()
          return
        }

        setState({ kind: 'error', message: messageFor(err) })
      }
    }

    load()

    return () => {
      ignore = true
    }
  }, [onUnauthorized])

  // Update the issue list without reloading the whole page.
  function replaceIssues(change: (issues: Issue[]) => Issue[]) {
    setState((current) =>
      current.kind === 'loaded'
        ? { kind: 'loaded', issues: change(current.issues) }
        : current,
    )
  }

  // Handle API errors and remember which issue caused the error.
  function failAction(id: string, err: unknown) {
    if (err instanceof ApiError && err.status === 401 && onUnauthorized) {
      onUnauthorized()
      return
    }

    setActionError({
      issueId: id,
      message: messageFor(err),
    })
  }

  // Create a new issue and collapse the mobile form after success.
  async function handleAdd(draft: IssueDraft) {
    const created = await createIssue(draft)
    replaceIssues((issues) => [...issues, created])
    notify('Issue added')
    setShowAddForm(false)
  }

  // Change an issue's status.
  async function handleStatusChange(id: string, status: Status) {
    setActionError(null)

    try {
      const updated = await setStatus(id, status)
      replaceIssues((issues) =>
        issues.map((i) => (i._id === id ? updated : i)),
      )
      notify('Status updated')
    } catch (err) {
      failAction(id, err)
    }
  }

  // Delete an issue after the user confirms.
  async function handleDelete(id: string) {
    setActionError(null)

    try {
      await deleteIssue(id)
      replaceIssues((issues) => issues.filter((i) => i._id !== id))
      notify('Issue deleted')
    } catch (err) {
      failAction(id, err)
    }
  }

  // Show a loading message while waiting for the API.
  if (state.kind === 'loading') {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading issues…
      </p>
    )
  }

  // Show an error if the issues could not be loaded.
  if (state.kind === 'error') {
    return (
      <p role="alert" className={alertClass}>
        {state.message}
      </p>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {/* Only show creation controls if the role allows them. */}
      {canCreate && (
        <div className="flex min-w-0 flex-col gap-3">
          {/* Show the expand/collapse button on mobile only. */}
          <Button
            type="button"
            className="flex h-11 w-full justify-between sm:hidden"
            aria-expanded={showAddForm}
            aria-controls="add-issue-form"
            onClick={() => setShowAddForm((current) => !current)}
          >
            <span className="flex items-center gap-2">
              {showAddForm ? (
                <Minus className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}

              {showAddForm ? 'Hide issue form' : 'Create new issue'}
            </span>

            <ChevronDown
              className={`h-4 w-4 transition-transform ${showAddForm ? 'rotate-180' : ''
                }`}
              aria-hidden="true"
            />
          </Button>

          {/* Keep the form visible on desktop and preserve mobile drafts. */}
          <div
            id="add-issue-form"
            className={showAddForm ? 'block min-w-0' : 'hidden min-w-0 sm:block'}
          >
            <AddIssueForm onAdd={handleAdd} />
          </div>
        </div>
      )}

      {state.issues.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No issues yet. Add the first one.
        </p>
      ) : (
        <IssueList
          issues={state.issues}
          onSelect={onSelect}
          onStatusChange={canChangeStatus ? handleStatusChange : undefined}
          onDelete={canDelete ? handleDelete : undefined}
          actionError={actionError}
        />
      )}
    </div>
  )
}