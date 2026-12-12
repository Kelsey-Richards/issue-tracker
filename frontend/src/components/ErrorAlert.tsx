import { ShieldAlert } from 'lucide-react'

type ErrorAlertProps = {
  message: string
}

// Display errors with a clear heading and helpful explanation.
export function ErrorAlert({ message }: ErrorAlertProps) {
  const cannotClose = message === 'Your role may not issue:close'

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4"
    >
      <ShieldAlert
        className="mt-1 h-5 w-5 shrink-0 text-destructive"
        aria-hidden="true"
      />

      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold text-destructive">
          {cannotClose ? 'Permission denied' : 'Unable to complete request'}
        </p>

        <p className="break-words text-sm text-foreground">
          {cannotClose
            ? 'Only Business Analysts have permission to close issues.'
            : message}
        </p>
      </div>
    </div>
  )
}