import { Link } from 'react-router'
import { ArrowRight, Bug, Sparkles, ThumbsUp, Users } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

// Describe the main features of BugHive.
const features = [
  {
    icon: Bug,
    title: 'Issue Tracking',
    description: 'Report, organize, assign, and track software issues in one workspace.',
  },
  {
    icon: Sparkles,
    title: 'AI Summaries',
    description: 'Turn lengthy issue reports into clear summaries and important key points.',
  },
  {
    icon: ThumbsUp,
    title: 'Issue Voting',
    description: 'Vote on issues and help your team prioritize what matters most.',
  },
]

const teamRoles = [
  'Developer',
  'Business Analyst',
  'Quality Analyst',
  'Product Manager',
  'Technical Manager',
]

// Introduce BugHive to visitors before they enter the workspace.
export function LandingPage() {
  const auth = useAuth()
  const signedIn = auth.status === 'signed-in'

  return (
    <div className="flex min-w-0 flex-col gap-12 py-6 sm:py-10">
      {/* Introduce the application. */}
      <section className="flex flex-col items-center gap-5 rounded-2xl border border-border bg-sidebar px-4 py-10 text-center sm:px-8 sm:py-16">
        <img
          src="/bughive-logo.png"
          alt="BugHive bee logo"
          className="h-36 w-36 object-contain sm:h-44 sm:w-44"
        />

        <p className="text-xs font-semibold tracking-widest text-secondary">
          YOUR TEAM. YOUR WORKSPACE. YOUR HIVE.
        </p>

        <h1 className="text-4xl font-bold tracking-tight text-primary sm:text-5xl">
          Welcome to BugHive
        </h1>

        <p className="text-xl font-semibold sm:text-2xl">
          Spot it. Track it. Fix it.
        </p>

        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          BugHive is a collaborative issue tracker that helps software
          teams report bugs, organize their work, and focus on what
          matters most.
        </p>

        <Link
          to={signedIn ? '/' : '/sign-in'}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-ring"
        >
          Enter the Hive
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      {/* Explain the main features of the application. */}
      <section className="flex flex-col gap-5">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-primary">
            Everything your team needs
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            Spend less time organizing and more time solving problems.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {features.map((feature) => (
            <article
              key={feature.title}
              className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-5"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <feature.icon
                  className="h-5 w-5"
                  aria-hidden="true"
                />
              </div>

              <h3 className="font-semibold">
                {feature.title}
              </h3>

              <p className="text-sm leading-relaxed text-muted-foreground">
                {feature.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Explain how the five roles work together. */}
      <section className="flex flex-col gap-5 rounded-2xl border border-secondary/30 bg-accent p-6 sm:p-8">
        <Users
          className="h-8 w-8 text-accent-foreground"
          aria-hidden="true"
        />

        <h2 className="text-2xl font-semibold text-accent-foreground">
          Better together
        </h2>

        <p className="text-sm leading-relaxed">
          Five specialized roles working toward one goal: better
          software. Each team member has the tools and permissions
          they need to contribute to the hive.
        </p>

        <div className="flex flex-wrap gap-2">
          {teamRoles.map((role) => (
            <span
              key={role}
              className="rounded-full border border-secondary/40 bg-secondary px-3 py-2 text-xs font-medium text-secondary-foreground"
            >
              {role}
            </span>
          ))}
        </div>
      </section>

      <footer className="border-t border-border pt-6 text-center">
        <p className="font-semibold text-primary">BugHive</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Spot it. Track it. Fix it.
        </p>
      </footer>
    </div>
  )
}