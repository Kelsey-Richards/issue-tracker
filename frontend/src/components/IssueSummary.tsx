
import { useState } from 'react'
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiError, suggestSummary, acceptSummary } from '../api'
import { useAuth } from '../auth/AuthContext'
import { can } from '../auth/permissions'
import type { Issue, SummarySuggestion, AiSummary } from '../types'

type IssueSummaryProps = {
  issue: Issue
}

export function IssueSummary({ issue }: IssueSummaryProps) {
  const auth = useAuth()
  const [suggestion, setSuggestion] = useState<SummarySuggestion | null>(null)
  const [savedSummary, setSavedSummary] = useState<AiSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Keep saved summaries collapsed until the user opens them.
  const [expanded, setExpanded] = useState(false)

  const canSummarize =
    auth.status === 'signed-in' &&
    can(auth.user.role, 'issue:summarize')

  const currentSummary = savedSummary ?? issue.aiSummary

  // Ask the AI for a suggestion without saving it.
  async function handleSummarize() {
    setLoading(true)
    setError(null)
    setSuggestion(null)

    try {
      const result = await suggestSummary(issue._id)
      setSuggestion(result)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not generate a summary. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  // Save the suggestion only after the user accepts it.
  async function handleAccept() {
    if (!suggestion) return

    setSaving(true)
    setError(null)

    try {
      const result = await acceptSummary(issue._id, suggestion)
      setSavedSummary(result)
      setSuggestion(null)
      setExpanded(true)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not save the summary. Please try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  // Discard the suggestion without changing the issue.
  function handleCancel() {
    setSuggestion(null)
    setError(null)
  }

  return (
    <section className="flex min-w-0 flex-col gap-3">
      {currentSummary && (
        <div className="rounded-lg border border-secondary/40 bg-accent p-3">
          {/* Allow users to expand or collapse a saved summary. */}
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="flex w-full items-center justify-between gap-2 rounded-md p-1 text-sm font-semibold text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {expanded ? 'Hide AI Summary' : 'Show AI Summary'}
            </span>

            {expanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {expanded && (
            <div>
              <p className="mt-3 break-words text-sm leading-relaxed">
                {currentSummary.summary}
              </p>

              {currentSummary.keyPoints.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 break-words pl-5 text-sm leading-relaxed">
                  {currentSummary.keyPoints.map((point, index) => (
                    <li key={index}>{point}</li>
                  ))}
                </ul>
              )}

              <p className="mt-3 border-t border-secondary/30 pt-3 text-xs text-accent-foreground">
                Accepted by {currentSummary.acceptedBy.fullName}
              </p>
            </div>
          )}
        </div>
      )}

      {canSummarize && !suggestion && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="h-auto min-h-9 whitespace-normal"
          disabled={loading || saving}
          onClick={handleSummarize}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {loading
            ? 'Generating summary...'
            : currentSummary
              ? 'Generate new summary'
              : 'Summarize with AI'}
        </Button>
      )}

      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          The AI is reading this issue.
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {suggestion && canSummarize && (
        <div className="flex flex-col gap-3 rounded-lg border border-secondary/40 bg-accent p-4">
          <h4 className="flex items-center gap-2 font-semibold text-accent-foreground">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            AI suggested summary
          </h4>

          <p className="break-words text-sm leading-relaxed">
            {suggestion.summary}
          </p>

          {suggestion.keyPoints.length > 0 && (
            <ul className="list-disc space-y-1 break-words pl-5 text-sm leading-relaxed">
              {suggestion.keyPoints.map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          )}

          <p className="border-t border-secondary/30 pt-3 text-xs text-accent-foreground">
            Review this suggestion before saving it.
            Nothing has been saved yet.
          </p>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={handleAccept}
            >
              {saving ? 'Saving...' : 'Accept'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={handleCancel}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
