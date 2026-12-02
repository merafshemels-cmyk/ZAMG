import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { sectionMeta, shadeClasses, type SectionKey } from '@/lib/recordSectionMeta'
import { cn } from '@/lib/utils'

export type { SectionKey } from '@/lib/recordSectionMeta'

export type RecordSectionCardProps = {
  section: SectionKey
  summaryValue: string
  summaryNote: string
  open: boolean
  onToggle: () => void
  onSummaryClick?: () => void
  summaryAriaLabel?: string
  action?: ReactNode
  timeLeft?: ReactNode
  form?: ReactNode
  children: ReactNode
  collapsedText?: string
}

export function RecordSectionCard({
  section,
  summaryValue,
  summaryNote,
  open,
  onToggle,
  onSummaryClick,
  summaryAriaLabel,
  action,
  timeLeft,
  form,
  children,
  collapsedText,
}: RecordSectionCardProps) {
  const meta = sectionMeta[section]
  const Icon = meta.icon

  const summary = (
    <>
      <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-lg', meta.iconClass)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <CardTitle>{meta.title}</CardTitle>
        <p className="mt-1 text-xs text-muted-foreground">{meta.description}</p>
        <p className="mt-2 truncate text-xl font-semibold leading-tight">{summaryValue}</p>
        <p className="mt-1 truncate text-xs text-muted-foreground">{summaryNote}</p>
      </span>
    </>
  )

  return (
    <Card
      className={cn(
        'overflow-hidden transition-all duration-200 hover:shadow-md',
        shadeClasses[meta.shade],
      )}
    >
      <CardHeader className="gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
        {onSummaryClick ? (
          <button
            type="button"
            onClick={onSummaryClick}
            aria-label={summaryAriaLabel}
            className="flex min-w-0 flex-1 items-start gap-3 rounded-md text-left transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {summary}
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-start gap-3">{summary}</div>
        )}
        <div className="flex shrink-0 items-center gap-2">
          {timeLeft}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`Toggle ${section} history`}
            aria-expanded={open}
            onClick={onToggle}
            className="text-xs"
          >
            History
            <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
          </Button>
          {action}
        </div>
      </CardHeader>
      <CardContent className="bg-background/70">
        {form}
        {open && !form ? <div className="animate-rise">{children}</div> : null}
        {!open && !form ? (
          <p className="text-sm text-muted-foreground">
            {collapsedText ?? 'Open History to view records.'}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
