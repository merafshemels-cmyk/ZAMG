import { ArrowRight, CheckCircle2, ClipboardList, Sprout } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const steps = [
  {
    icon: ClipboardList,
    title: '1. Farmer records',
    text: 'The farmer enters daily information for the correct Chicken shed and submits a report.',
  },
  {
    icon: CheckCircle2,
    title: '2. Manager reviews',
    text: 'The manager approves the report or rejects it with a clear reason.',
  },
  {
    icon: Sprout,
    title: '3. Owner reviews',
    text: 'The owner sees approved information and can also see pending and rejected statuses.',
  },
]

type WelcomePageProps = {
  onContinue?: () => void
}

export function WelcomePage({ onContinue }: WelcomePageProps) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setVisible(true), 50)
    return () => window.clearTimeout(t)
  }, [])

  function handleContinue() {
    if (onContinue) onContinue()
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-emerald-50/60 via-background to-background">
      <header className="border-b border-border/80 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Sprout className="size-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold tracking-tight">ZAMG</span>
          </div>
          <Button variant="outline" size="sm" onClick={handleContinue}>
            Open app
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-14 sm:px-6 sm:py-20">
        <div
          className={`max-w-3xl transition-all duration-700 ease-out ${visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}
        >
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">
            Poultry farm management
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Welcome to ZAMG
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
            ZAMG helps manage daily poultry farm activities, including chickens,
            feed, health, mortality and finances.
          </p>
          <Button size="lg" className="mt-8" onClick={handleContinue}>
            Open app
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>

        <section
          className={`mt-16 transition-all delay-150 duration-700 ease-out ${visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}
          aria-labelledby="how-it-works"
        >
          <h2 id="how-it-works" className="text-2xl font-semibold tracking-tight">
            How the application works
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Each daily record belongs to a Chicken shed and follows a simple
            review process before it becomes official.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }) => (
              <Card key={title} className="h-full transition-shadow hover:shadow-md">
                <CardHeader>
                  <span className="mb-2 flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <CardTitle>{title}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm leading-relaxed text-muted-foreground">
                  {text}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/80 py-6">
        <p className="text-center text-sm text-muted-foreground">
          ZAMG — Broiler farm record and approval system
        </p>
      </footer>
    </div>
  )
}
