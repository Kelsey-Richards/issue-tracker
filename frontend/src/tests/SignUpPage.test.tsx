import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/AuthContext'
import { SignUpPage } from '../pages/SignUpPage'
import { authClient } from '../lib/authClient'
import { signedInAs, signedOut } from './authHelpers'

vi.mock('../lib/authClient', () => ({
  authClient: {
    signUp: { email: vi.fn() },
  },
}))

const signUpEmail = vi.mocked(authClient.signUp.email)

beforeEach(() => {
  signUpEmail.mockReset()
})

// Render the registration page with a pretend session.
function renderSignUp(initial = signedOut) {
  return render(
    <AuthContext.Provider value={initial}>
      <MemoryRouter initialEntries={['/sign-up']}>
        <Routes>
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route path="/" element={<p>Home page</p>} />
          <Route path="/sign-in" element={<p>Sign in page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

// Fill in the registration form with test information.
async function fillForm(
  email = 'tester@example.com',
  password = 'TestPassword123!',
  confirmPassword = password,
) {
  await userEvent.type(screen.getByLabelText('Full name'), 'Test User')
  await userEvent.type(screen.getByLabelText('Email'), email)
  await userEvent.type(screen.getByLabelText('Password', { exact: true }), password)
  await userEvent.type(screen.getByLabelText('Confirm password'), confirmPassword)
}

// Submit the registration form.
async function submitForm() {
  await userEvent.click(
    screen.getByRole('button', { name: 'Create account' }),
  )
}

describe('SignUpPage', () => {
  it('shows all registration fields', () => {
    renderSignUp()

    expect(screen.getByLabelText('Full name')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password', { exact: true })).toHaveAttribute('type', 'password')
    expect(screen.getByLabelText('Confirm password')).toHaveAttribute('type', 'password')
  })

  it('rejects empty fields', async () => {
    renderSignUp()
    await submitForm()

    expect(await screen.findByText('Full name is required')).toBeInTheDocument()
    expect(signUpEmail).not.toHaveBeenCalled()
  })

  it('rejects an invalid email address', async () => {
    renderSignUp()
    await fillForm('invalid-email')
    await submitForm()

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(signUpEmail).not.toHaveBeenCalled()
  })

  it('rejects passwords shorter than eight characters', async () => {
    renderSignUp()
    await fillForm('tester@example.com', 'short')
    await submitForm()

    expect(await screen.findByText('Password must be at least 8 characters')).toBeInTheDocument()
    expect(signUpEmail).not.toHaveBeenCalled()
  })

  it('rejects mismatched passwords', async () => {
    renderSignUp()
    await fillForm('tester@example.com', 'TestPassword123!', 'DifferentPassword!')
    await submitForm()

    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument()
    expect(signUpEmail).not.toHaveBeenCalled()
  })

  it('sends valid registration information without a role', async () => {
    signUpEmail.mockResolvedValue({
      data: { user: {} },
      error: null,
    } as never)

    renderSignUp()
    await fillForm()
    await submitForm()

    expect(signUpEmail).toHaveBeenCalledTimes(1)
    expect(signUpEmail).toHaveBeenCalledWith({
      name: 'Test User',
      email: 'tester@example.com',
      password: 'TestPassword123!',
    })
  })

  it('shows an error when registration is refused', async () => {
    signUpEmail.mockResolvedValue({
      data: null,
      error: { message: 'This email is already registered' },
    } as never)

    renderSignUp()
    await fillForm()
    await submitForm()

    expect(await screen.findByText('This email is already registered')).toBeInTheDocument()
  })

  it('shows a friendly message when the server cannot be reached', async () => {
    signUpEmail.mockRejectedValue(new Error('Network error'))

    renderSignUp()
    await fillForm()
    await submitForm()

    expect(await screen.findByText('Could not reach the server. Please try again.')).toBeInTheDocument()
  })

  it('redirects a signed-in user to the issue list', () => {
    renderSignUp(signedInAs('developer'))

    expect(screen.getByText('Home page')).toBeInTheDocument()
  })

  it('provides a link back to the sign-in page', async () => {
    renderSignUp()

    await userEvent.click(screen.getByRole('link', { name: 'Sign in' }))

    expect(screen.getByText('Sign in page')).toBeInTheDocument()
  })
})