import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useAuth } from '../auth/AuthContext'
import { authClient } from '../lib/authClient'

// Check that the email and password are valid.
const signInSchema = z.object({
  email: z.email(),
  password: z.string().min(1, 'Password is required'),
})

type SignInValues = z.infer<typeof signInSchema>

// Explain sign-in problems in a friendly way.
function describeProblem(code: string | null): string | null {
  if (code === null) return null
  if (code === 'account_not_linked') {
    return 'That Google email already belongs to a password account, so Google cannot sign you in to it. Sign in with your email and password instead.'
  }
  return 'Sign-in did not work. Please try again.'
}

export function SignInPage() {
  const auth = useAuth()
  const location = useLocation()
  const [params] = useSearchParams()

  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  })

  // Remember which page the person wanted to visit.
  const from =
    typeof location.state === 'object' &&
      location.state !== null &&
      'from' in location.state &&
      typeof location.state.from === 'string'
      ? location.state.from
      : '/'

  const linkProblem = describeProblem(params.get('error'))

  // Ask the server to sign in using email and password.
  async function onValid(values: SignInValues) {
    const { error } = await authClient.signIn.email(values)

    if (error) {
      form.setError('root.server', {
        message: error.message ?? 'Sign-in did not work',
      })
    }
  }

  // Once signed in, return to the requested page.
  if (auth.status === 'signed-in') {
    return <Navigate to={from} replace />
  }

  // Start Google sign-in and explain errors if it is unavailable.
  async function onGoogle() {
    try {
      const { error } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: `${window.location.origin}/`,
        errorCallbackURL: `${window.location.origin}/sign-in`,
      })

      if (error) {
        form.setError('root.server', {
          message: 'Google sign-in is unavailable. Please sign in with your email and password.',
        })
      }
    } catch {
      form.setError('root.server', {
        message: 'Google sign-in is unavailable. Please sign in with your email and password.',
      })
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-md min-w-0 flex-col gap-6 py-6 sm:py-10">
      <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8">

        {/* Welcome users with the BugHive branding. */}
        <div className="flex flex-col items-center gap-3 text-center">
          <img
            src="/bughive-logo.png"
            alt="BugHive bee logo"
            className="h-28 w-28 object-contain"
          />

          <h2 className="text-3xl font-bold text-primary">
            Sign in
          </h2>

          <p className="font-medium text-secondary">
            Welcome back! Your hive is waiting for you.
          </p>

          <p className="text-sm text-muted-foreground">
            Sign in to access your team's workspace.
          </p>
        </div>

        <div className="border-t border-border" />

        {linkProblem && (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {linkProblem}
          </p>
        )}

        <form onSubmit={form.handleSubmit(onValid)} noValidate>
          <FieldGroup>
            <Controller
              name="email"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sign-in-email">Email</FieldLabel>
                  <Input
                    {...field}
                    id="sign-in-email"
                    type="email"
                    autoComplete="email"
                    placeholder="Enter your email"
                    className="h-11 bg-background"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="password"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sign-in-password">Password</FieldLabel>
                  <Input
                    {...field}
                    id="sign-in-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="h-11 bg-background"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            {form.formState.errors.root?.server?.message && (
              <FieldError>
                {form.formState.errors.root.server.message}
              </FieldError>
            )}

            <Button
              type="submit"
              className="h-11 w-full font-semibold"
              disabled={form.formState.isSubmitting}
            >
              Sign in
            </Button>
          </FieldGroup>
        </form>

        <div className="flex items-center gap-3">
          <div className="flex-1 border-t border-border" />
          <span className="text-xs text-muted-foreground">or</span>
          <div className="flex-1 border-t border-border" />
        </div>

        <Button
          type="button"
          variant="outline"
          className="h-11 w-full"
          onClick={onGoogle}
        >
          Sign in with Google
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Don't have an account?{' '}
          <Link
            to="/sign-up"
            className="font-medium text-primary hover:underline"
          >
            Create an account
          </Link>
        </p>

        <Link
          to="/welcome"
          className="flex items-center justify-center gap-2 text-sm text-secondary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Better software starts together.
      </p>
    </section>
  )
}