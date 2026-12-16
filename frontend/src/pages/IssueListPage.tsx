import { useEffect, useState } from 'react'
import { ApiError, createIssue, deleteIssue, listIssues, setStatus } from '../api'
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

  // Load issues from the API when the page opens.
  useEffect(() => {
    let ignore = false

    const load = async () => {
      try {
        const issues = await listIssues()
        if (!ignore) setState({ kind: 'loaded', issues })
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

  // Create a new issue and add it to the list.
  async function handleAdd(draft: IssueDraft) {
    const created = await createIssue(draft)
    replaceIssues((issues) => [...issues, created])
    notify('Issue added')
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
    <div className="flex flex-col gap-6">
      {/* Only show the Add issue form if the role allows it. */}
      {canCreate && <AddIssueForm onAdd={handleAdd} />}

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