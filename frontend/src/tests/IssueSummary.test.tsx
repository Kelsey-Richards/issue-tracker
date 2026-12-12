import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IssueSummary } from '../components/IssueSummary'
import { AuthContext } from '../auth/AuthContext'
import type { AuthState } from '../auth/AuthContext'
import { ApiError, suggestSummary, acceptSummary } from '../api'
import type { Issue } from '../types'

// Mock the API so the tests do not call Groq or MongoDB.
vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api')>()

  return {
    ...actual,
    suggestSummary: vi.fn(),
    acceptSummary: vi.fn(),
  }
})

const issue: Issue = {
  _id: '64f0c0ffee0c0ffee0c0ff01',
  title: 'Login button not working',
  description: 'The login button stops responding on mobile devices.',
  stepsToReproduce: 'Open the login page on a phone.',
  priority: 'medium',
  status: 'open',
  author: {
    userId: 'u1',
    fullName: 'Dana Dev',
  },
  createdOn: '2026-12-08T00:00:00.000Z',
}

const suggestion = {
  summary: 'The login button is unresponsive on mobile devices.',
  keyPoints: [
    'Affects mobile users',
    'Login button stops responding',
  ],
}

const savedSummary = {
  ...suggestion,
  acceptedBy: {
    userId: 'u1',
    fullName: 'Dana Dev',
  },
  acceptedAt: '2026-12-08T00:00:00.000Z',
}

// Render the component with a signed-in user and a role.
function renderSummary(
  role = 'developer',
  currentIssue = issue,
) {
  const auth: AuthState = {
    status: 'signed-in',
    user: {
      id: 'u1',
      name: 'Dana Dev',
      email: 'dana@example.com',
      role,
    },
  }

  return render(
    <AuthContext.Provider value={auth}>
      <IssueSummary issue={currentIssue} />
    </AuthContext.Provider>,
  )
}

beforeEach(() => {
  vi.mocked(suggestSummary).mockReset()
  vi.mocked(acceptSummary).mockReset()

  vi.mocked(suggestSummary).mockResolvedValue(suggestion)
  vi.mocked(acceptSummary).mockResolvedValue(savedSummary)
})

describe('IssueSummary', () => {
  it('shows the summarize button for an allowed role', () => {
    renderSummary()

    expect(
      screen.getByRole('button', { name: 'Summarize with AI' }),
    ).toBeInTheDocument()
  })

  it('hides the summarize button for an unauthorized role', () => {
    renderSummary('none')

    expect(
      screen.queryByRole('button', { name: 'Summarize with AI' }),
    ).not.toBeInTheDocument()
  })

  it('hides the summarize button when signed out', () => {
    render(
      <AuthContext.Provider value={{ status: 'signed-out' }}>
        <IssueSummary issue={issue} />
      </AuthContext.Provider>,
    )

    expect(
      screen.queryByRole('button', { name: 'Summarize with AI' }),
    ).not.toBeInTheDocument()
  })

  // Show a loading message while waiting for the AI.
  it('shows a loading message while generating a summary', async () => {
    vi.mocked(suggestSummary).mockImplementation(
      () => new Promise(() => { }),
    )

    renderSummary()

    await userEvent.click(
      screen.getByRole('button', { name: 'Summarize with AI' }),
    )

    expect(screen.getByRole('status')).toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: 'Generating summary...' }),
    ).toBeDisabled()
  })

  // Generating a suggestion must not save it.
  it('shows the suggestion without saving it', async () => {
    renderSummary()

    await userEvent.click(
      screen.getByRole('button', { name: 'Summarize with AI' }),
    )

    expect(
      await screen.findByText(suggestion.summary),
    ).toBeInTheDocument()

    expect(screen.getByText(suggestion.keyPoints[0]))
      .toBeInTheDocument()

    expect(suggestSummary).toHaveBeenCalledWith(issue._id)
    expect(acceptSummary).not.toHaveBeenCalled()
  })

  // Canceling removes the preview without saving anything.
  it('discards the suggestion when Cancel is clicked', async () => {
    renderSummary()

    await userEvent.click(
      screen.getByRole('button', { name: 'Summarize with AI' }),
    )

    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancel' }),
    )

    expect(
      screen.queryByText(suggestion.summary),
    ).not.toBeInTheDocument()

    expect(acceptSummary).not.toHaveBeenCalled()
  })

  // Accepting the suggestion saves it and shows the saved summary.
  it('saves the suggestion when Accept is clicked', async () => {
    renderSummary()

    await userEvent.click(
      screen.getByRole('button', { name: 'Summarize with AI' }),
    )

    await userEvent.click(
      await screen.findByRole('button', { name: 'Accept' }),
    )

    await waitFor(() => {
      expect(acceptSummary).toHaveBeenCalledWith(
        issue._id,
        suggestion,
      )
    })

    expect(
      await screen.findByText('Accepted by Dana Dev'),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', { name: 'Accept' }),
    ).not.toBeInTheDocument()
  })

  // Saved summaries should start collapsed.
  it('keeps saved summaries collapsed by default', () => {
    renderSummary('developer', {
      ...issue,
      aiSummary: savedSummary,
    })

    expect(
      screen.getByRole('button', { name: 'Show AI Summary' }),
    ).toHaveAttribute('aria-expanded', 'false')

    expect(
      screen.queryByText(savedSummary.summary),
    ).not.toBeInTheDocument()
  })

  // Users can open and close a saved summary.
  it('expands and collapses a saved summary', async () => {
    renderSummary('developer', {
      ...issue,
      aiSummary: savedSummary,
    })

    await userEvent.click(
      screen.getByRole('button', { name: 'Show AI Summary' }),
    )

    expect(
      screen.getByText(savedSummary.summary),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Accepted by Dana Dev'),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: 'Hide AI Summary' }),
    ).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(
      screen.getByRole('button', { name: 'Hide AI Summary' }),
    )

    expect(
      screen.queryByText(savedSummary.summary),
    ).not.toBeInTheDocument()

    expect(suggestSummary).not.toHaveBeenCalled()
    expect(acceptSummary).not.toHaveBeenCalled()
  })

  it('shows a friendly rate-limit message', async () => {
    vi.mocked(suggestSummary).mockRejectedValue(
      new ApiError(
        429,
        'The assistant is busy. Try again in 12 seconds.',
      ),
    )

    renderSummary()

    await userEvent.click(
      screen.getByRole('button', { name: 'Summarize with AI' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Try again in 12 seconds.',
    )
  })

  it('shows a friendly message for an unusable AI answer', async () => {
    vi.mocked(suggestSummary).mockRejectedValue(
      new ApiError(
        502,
        'The assistant gave an answer I could not use. Try again.',
      ),
    )

    renderSummary()

    await userEvent.click(
      screen.getByRole('button', { name: 'Summarize with AI' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'could not use',
    )
  })

  it('keeps the suggestion available if saving fails', async () => {
    vi.mocked(acceptSummary).mockRejectedValue(
      new ApiError(500, 'Could not save the summary'),
    )

    renderSummary()

    await userEvent.click(
      screen.getByRole('button', { name: 'Summarize with AI' }),
    )

    await userEvent.click(
      await screen.findByRole('button', { name: 'Accept' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the summary',
    )

    expect(screen.getByText(suggestion.summary))
      .toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: 'Accept' }),
    ).toBeEnabled()
  })
})