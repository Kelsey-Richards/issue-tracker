import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '../auth/AuthContext'
import { can } from '../auth/permissions'
import {
  ApiError,
  listRankedIssues,
  addVote,
  removeOwnVote,
  removeUserVote,
} from '../api'
import type { RankedIssue } from '../types'

type VotingPageProps = {
  onUnauthorized?: () => void
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; issues: RankedIssue[] }

export function VotingPage({ onUnauthorized }: VotingPageProps) {
  const auth = useAuth()
  const role = auth.status === 'signed-in' ? auth.user.role : undefined

  const canView = can(role, 'vote:view')
  const canVote = can(role, 'vote:create')
  const canRemoveOwn = can(role, 'vote:deleteOwn')
  const canManageVotes = can(role, 'vote:deleteAny')

  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  // Load the ranked issues from the backend.
  const loadIssues = useCallback(async () => {
    try {
      const issues = await listRankedIssues()

      setState({ kind: 'loaded', issues })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized?.()
      }

      setState({
        kind: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Could not load ranked issues.',
      })
    }
  }, [onUnauthorized])

  // Load issues when an authorized user opens the page.
  useEffect(() => {
    if (canView) {
      setState({ kind: 'loading' })
      void loadIssues()
    }
  }, [canView, loadIssues])

  // Add or remove the current user's vote.
  async function handleVote(issue: RankedIssue) {
    if (busy) return
    if (issue.hasVoted ? !canRemoveOwn : !canVote) return

    setBusy(true)
    setActionError('')

    try {
      if (issue.hasVoted) {
        await removeOwnVote(issue._id)
      } else {
        await addVote(issue._id)
      }

      // Reload so the vote counts and rankings stay accurate.
      await loadIssues()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized?.()
      }

      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Could not update your vote.',
      )
    } finally {
      setBusy(false)
    }
  }

  // Remove another user's vote when permission is granted.
  async function handleRemoveUserVote(
    issueId: string,
    userId: string,
  ) {
    if (busy || !canManageVotes) return

    setBusy(true)
    setActionError('')

    try {
      await removeUserVote(issueId, userId)
      await loadIssues()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized?.()
      }

      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Could not remove this vote.',
      )
    } finally {
      setBusy(false)
    }
  }

  // Prevent users without permission from viewing the page.
  if (!canView) {
    return (
      <p role="alert" className="text-sm text-muted-foreground">
        You do not have permission to view issue voting.
      </p>
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Top Voted Issues</h2>
        <p className="text-sm text-muted-foreground">
          Vote for issues you think should be prioritized.
        </p>
      </div>

      {state.kind === 'loading' && (
        <div
          role="status"
          aria-label="Loading ranked issues"
          className="flex flex-col gap-3"
        >
          <p className="text-sm text-muted-foreground">
            Loading ranked issues...
          </p>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}

      {state.kind === 'error' && (
        <div className="flex flex-col items-start gap-2">
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {state.message}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setState({ kind: 'loading' })
              void loadIssues()
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {actionError && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {actionError}
        </p>
      )}

      {state.kind === 'loaded' && state.issues.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No issues available to vote on yet.
        </p>
      )}

      {state.kind === 'loaded' &&
        state.issues.map((issue, index) => (
          <Card key={issue._id}>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">Rank #{index + 1}</Badge>
                <Badge>{issue.status}</Badge>
                <Badge variant="outline">
                  Priority: {issue.priority}
                </Badge>
              </div>

              <h3 className="break-words text-base font-medium">
                {issue.title}
              </h3>

              <p className="break-words text-sm text-muted-foreground">
                {issue.description}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-semibold">
                  {issue.voteCount}{' '}
                  {issue.voteCount === 1 ? 'vote' : 'votes'}
                </span>

                {issue.hasVoted && (
                  <Badge variant="secondary">Voted</Badge>
                )}

                {((issue.hasVoted && canRemoveOwn) ||
                  (!issue.hasVoted && canVote)) && (
                    <Button
                      type="button"
                      size="sm"
                      variant={issue.hasVoted ? 'outline' : 'default'}
                      disabled={busy}
                      onClick={() => void handleVote(issue)}
                    >
                      {issue.hasVoted ? 'Remove my vote' : 'Upvote'}
                    </Button>
                  )}

                <Link
                  to={`/edit/${issue._id}`}
                  className="text-sm text-primary underline"
                >
                  View issue
                </Link>
              </div>

              {/* Only authorized managers can see and remove other votes. */}
              {canManageVotes && issue.voters && (
                <div className="flex flex-col gap-2 border-t pt-3">
                  <h4 className="text-sm font-medium">
                    Manage votes
                  </h4>

                  {issue.voters.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No votes yet.
                    </p>
                  )}

                  {issue.voters.map((voter) => (
                    <div
                      key={voter.userId}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="break-all text-sm">
                        {voter.fullName}
                      </span>

                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={busy}
                        onClick={() =>
                          void handleRemoveUserVote(
                            issue._id,
                            voter.userId,
                          )
                        }
                      >
                        Remove vote
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
    </section>
  )
}