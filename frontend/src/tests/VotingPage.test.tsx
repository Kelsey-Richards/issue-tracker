import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { VotingPage } from '../pages/VotingPage'
import type { RankedIssue } from '../types'

// Mock the API and the signed-in user's role.
const mocks = vi.hoisted(() => ({
  listRankedIssues: vi.fn(),
  addVote: vi.fn(),
  removeOwnVote: vi.fn(),
  removeUserVote: vi.fn(),
  useAuth: vi.fn(),
}))

vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  listRankedIssues: mocks.listRankedIssues,
  addVote: mocks.addVote,
  removeOwnVote: mocks.removeOwnVote,
  removeUserVote: mocks.removeUserVote,
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: mocks.useAuth,
}))

// Create a sample issue for our voting tests.
const issue: RankedIssue = {
  _id: 'issue-1',
  title: 'Login button not working',
  description: 'The login button stops responding.',
  stepsToReproduce: 'Click the login button.',
  priority: 'medium',
  status: 'open',
  author: {
    userId: 'u1',
    fullName: 'Dana Dev',
  },
  createdOn: '2026-12-11T12:00:00.000Z',
  voteCount: 2,
  hasVoted: false,
}

// Change the signed-in user's role for permission tests.
function setRole(role: string) {
  mocks.useAuth.mockReturnValue({
    status: 'signed-in',
    user: {
      id: 'u1',
      name: 'Dana Dev',
      role,
    },
  })
}

// Render the page inside a router.
function renderPage(onUnauthorized?: () => void) {
  return render(
    <MemoryRouter>
      <VotingPage onUnauthorized={onUnauthorized} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()

  setRole('developer')

  mocks.listRankedIssues.mockResolvedValue([issue])
  mocks.addVote.mockResolvedValue(undefined)
  mocks.removeOwnVote.mockResolvedValue(undefined)
  mocks.removeUserVote.mockResolvedValue(undefined)
})

describe('VotingPage', () => {
  it('shows a loading state while issues are loading', () => {
    mocks.listRankedIssues.mockReturnValue(
      new Promise(() => { }),
    )

    renderPage()

    expect(
      screen.getByRole('status', {
        name: 'Loading ranked issues',
      }),
    ).toBeInTheDocument()
  })

  it('shows an error when loading fails', async () => {
    mocks.listRankedIssues.mockRejectedValue(
      new Error('Network error'),
    )

    renderPage()

    expect(
      await screen.findByText('Could not load ranked issues.'),
    ).toBeInTheDocument()
  })

  it('shows an empty state when there are no issues', async () => {
    mocks.listRankedIssues.mockResolvedValue([])

    renderPage()

    expect(
      await screen.findByText(
        'No issues available to vote on yet.',
      ),
    ).toBeInTheDocument()
  })

  it('displays the ranked issue and its vote count', async () => {
    renderPage()

    expect(
      await screen.findByText('Login button not working'),
    ).toBeInTheDocument()

    expect(screen.getByText('Rank #1')).toBeInTheDocument()
    expect(screen.getByText('2 votes')).toBeInTheDocument()
  })

  it('displays issues in their ranked order', async () => {
    mocks.listRankedIssues.mockResolvedValue([
      issue,
      {
        ...issue,
        _id: 'issue-2',
        title: 'Dashboard loading slowly',
        voteCount: 1,
      },
    ])

    renderPage()

    await screen.findByText('Dashboard loading slowly')

    const headings = screen.getAllByRole('heading', {
      level: 3,
    })

    expect(headings[0]).toHaveTextContent(
      'Login button not working',
    )
    expect(headings[1]).toHaveTextContent(
      'Dashboard loading slowly',
    )
  })

  it('adds a vote and reloads the updated vote count', async () => {
    const user = userEvent.setup()

    mocks.listRankedIssues
      .mockResolvedValueOnce([issue])
      .mockResolvedValueOnce([
        {
          ...issue,
          voteCount: 3,
          hasVoted: true,
        },
      ])

    renderPage()

    await user.click(
      await screen.findByRole('button', {
        name: 'Upvote',
      }),
    )

    expect(mocks.addVote).toHaveBeenCalledWith('issue-1')

    expect(
      await screen.findByText('3 votes'),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Remove my vote',
      }),
    ).toBeInTheDocument()
  })

  it('removes the signed-in user’s own vote', async () => {
    const user = userEvent.setup()

    mocks.listRankedIssues
      .mockResolvedValueOnce([
        {
          ...issue,
          hasVoted: true,
        },
      ])
      .mockResolvedValueOnce([
        {
          ...issue,
          voteCount: 1,
          hasVoted: false,
        },
      ])

    renderPage()

    await user.click(
      await screen.findByRole('button', {
        name: 'Remove my vote',
      }),
    )

    expect(mocks.removeOwnVote).toHaveBeenCalledWith(
      'issue-1',
    )

    expect(
      await screen.findByText('1 vote'),
    ).toBeInTheDocument()
  })

  it('shows an error when voting fails', async () => {
    const user = userEvent.setup()

    mocks.addVote.mockRejectedValue(
      new Error('Network error'),
    )

    renderPage()

    await user.click(
      await screen.findByRole('button', {
        name: 'Upvote',
      }),
    )

    expect(
      await screen.findByText('Could not update your vote.'),
    ).toBeInTheDocument()
  })

  it('hides manager controls from developers', async () => {
    mocks.listRankedIssues.mockResolvedValue([
      {
        ...issue,
        voters: [
          {
            userId: 'u2',
            fullName: 'Another User',
            createdAt: '2026-12-11T12:00:00.000Z',
          },
        ],
      },
    ])

    renderPage()

    await screen.findByText('Login button not working')

    expect(
      screen.queryByText('Manage votes'),
    ).not.toBeInTheDocument()

    expect(
      screen.queryByText('Another User'),
    ).not.toBeInTheDocument()
  })

  it('shows manager controls to technical managers', async () => {
    setRole('technicalManager')

    mocks.listRankedIssues.mockResolvedValue([
      {
        ...issue,
        voters: [
          {
            userId: 'u2',
            fullName: 'Another User',
            createdAt: '2026-12-11T12:00:00.000Z',
          },
        ],
      },
    ])

    renderPage()

    expect(
      await screen.findByText('Manage votes'),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Another User'),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Remove vote',
      }),
    ).toBeInTheDocument()
  })

  it('allows a technical manager to remove another vote', async () => {
    const user = userEvent.setup()

    setRole('technicalManager')

    mocks.listRankedIssues
      .mockResolvedValueOnce([
        {
          ...issue,
          voters: [
            {
              userId: 'u2',
              fullName: 'Another User',
              createdAt: '2026-12-11T12:00:00.000Z',
            },
          ],
        },
      ])
      .mockResolvedValueOnce([
        {
          ...issue,
          voteCount: 1,
          voters: [],
        },
      ])

    renderPage()

    await user.click(
      await screen.findByRole('button', {
        name: 'Remove vote',
      }),
    )

    expect(mocks.removeUserVote).toHaveBeenCalledWith(
      'issue-1',
      'u2',
    )

    await waitFor(() => {
      expect(
        screen.queryByText('Another User'),
      ).not.toBeInTheDocument()
    })
  })

  it('prevents users without a role from viewing voting', () => {
    setRole('none')

    renderPage()

    expect(
      screen.getByText(
        'You do not have permission to view issue voting.',
      ),
    ).toBeInTheDocument()

    expect(
      mocks.listRankedIssues,
    ).not.toHaveBeenCalled()
  })

  it('allows the user to retry after loading fails', async () => {
    const user = userEvent.setup()

    mocks.listRankedIssues
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([issue])

    renderPage()

    await user.click(
      await screen.findByRole('button', {
        name: 'Try again',
      }),
    )

    expect(
      await screen.findByText('Login button not working'),
    ).toBeInTheDocument()
  })
})