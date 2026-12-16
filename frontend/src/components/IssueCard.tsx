import { useState } from 'react'
import { Sparkles, ChevronDown } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { IssueSummary } from './IssueSummary'
import { ErrorAlert } from './ErrorAlert'
import { useAuth } from '../auth/AuthContext'
import { can } from '../auth/permissions'
import type { Issue, Status } from '../types'

type IssueCardProps = {
  issue: Issue
  onSelect?: (id: string) => void
  onStatusChange?: (id: string, status: Status) => void
  onDelete?: (id: string) => void
  actionError?: string
}

// Choose a different badge style based on the issue's priority.
const priorityBadge = {
  low: 'secondary',
  medium: 'outline',
  high: 'destructive',
} as const

// Give each issue status its own color.
const statusBadge = {
  open: 'default',
  'in-progress': 'outline',
  closed: 'secondary',
} as const

export function IssueCard({
  issue,
  onSelect,
  onStatusChange,
  onDelete,
  actionError,
}: IssueCardProps) {
  const [confirming, setConfirming] = useState(false)
  const auth = useAuth()

  // Check whether the signed-in user can generate AI summaries.
  const canSummarize =
    auth.status === 'signed-in' &&
    can(auth.user.role, 'issue:summarize')

  return (
    <article className="h-full min-w-0">
      <Card className="h-full border border-border shadow-sm transition-colors hover:border-primary/50">
        <CardContent className="flex h-full min-w-0 flex-col gap-4">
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

          <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
            {onSelect && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSelect(issue._id)}
              >
                View
              </Button>
            )}

            {onStatusChange && (
              <label className="flex flex-wrap items-center gap-2 text-sm">
                Status

                <NativeSelect
                  size="sm"
                  value={issue.status}
                  onChange={(e) => {
                    const next = e.target.value

                    if (
                      next === 'open' ||
                      next === 'in-progress' ||
                      next === 'closed'
                    ) {
                      onStatusChange(issue._id, next)
                    }
                  }}
                >
                  <NativeSelectOption value="open">
                    open
                  </NativeSelectOption>

                  <NativeSelectOption value="in-progress">
                    in-progress
                  </NativeSelectOption>

                  <NativeSelectOption value="closed">
                    closed
                  </NativeSelectOption>
                </NativeSelect>
              </label>
            )}

            {onDelete && !confirming && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={() => setConfirming(true)}
              >
                Delete
              </Button>
            )}

            {onDelete && confirming && (
              <span className="flex flex-wrap items-center gap-2 text-sm">
                <span>Delete this issue?</span>

                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => onDelete(issue._id)}
                >
                  Yes, delete
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirming(false)}
                >
                  Cancel
                </Button>
              </span>
            )}
          </div>

          {/* Show failed actions directly on the affected issue. */}
          {actionError && (
            <ErrorAlert message={actionError} />
          )}
        </CardContent>
      </Card>
    </article>
  )
}