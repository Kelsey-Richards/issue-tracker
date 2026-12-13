import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { Link, Navigate } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useAuth } from '../auth/AuthContext'
import { authClient } from '../lib/authClient'

// Validate the registration form before sending it to the server.
const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required'),
  email: z.email('Enter a valid email address'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((values) => values.password === values.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

type SignUpValues = z.infer<typeof signUpSchema>

export function SignUpPage() {
  const auth = useAuth()

  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  })

  // Create the account using Better Auth.
  async function onValid(values: SignUpValues) {
    form.clearErrors('root.server')

    try {
      const { error } = await authClient.signUp.email({
        name: values.name,
        email: values.email,
        password: values.password,
      })

      if (error) {
        form.setError('root.server', {
          message: error.message ?? 'Could not create your account.',
        })
      }
    } catch {
      form.setError('root.server', {
        message: 'Could not reach the server. Please try again.',
      })
    }
  }

  // Send registered users to the issue list once signed in.
  if (auth.status === 'signed-in') {
    return <Navigate to="/" replace />
  }

  return (
    <section className="mx-auto flex w-full max-w-md min-w-0 flex-col gap-6 py-6 sm:py-10">
      <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8">

        {/* Display the BugHive branding. */}
        <div className="flex flex-col items-center gap-3 text-center">
          <img
            src="/bughive-logo.png"
            alt="BugHive bee logo"
            className="h-28 w-28 object-contain"
          />

          <h2 className="text-3xl font-bold text-primary">
            Create an account
          </h2>

          <p className="font-medium text-secondary">
            Find your place in the hive.
          </p>

          <p className="text-sm text-muted-foreground">
            Join your team's BugHive workspace.
          </p>
        </div>

        <div className="border-t border-border" />

        <form onSubmit={form.handleSubmit(onValid)} noValidate>
          <FieldGroup>
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sign-up-name">
                    Full name
                  </FieldLabel>
                  <Input
                    {...field}
                    id="sign-up-name"
                    autoComplete="name"
                    placeholder="Enter your name"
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
              name="email"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sign-up-email">
                    Email
                  </FieldLabel>
                  <Input
                    {...field}
                    id="sign-up-email"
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
                  <FieldLabel htmlFor="sign-up-password">
                    Password
                  </FieldLabel>
                  <Input
                    {...field}
                    id="sign-up-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Create a password"
                    className="h-11 bg-background"
                    aria-invalid={fieldState.invalid}
                  />
                  <p className="text-xs text-muted-foreground">
                    Use at least 8 characters.
                  </p>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="confirmPassword"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sign-up-confirm-password">
                    Confirm password
                  </FieldLabel>
                  <Input
                    {...field}
                    id="sign-up-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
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
              {form.formState.isSubmitting
                ? 'Creating account...'
                : 'Create account'}
            </Button>
          </FieldGroup>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link
            to="/sign-in"
            className="font-medium text-primary hover:underline"
          >
            Sign in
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