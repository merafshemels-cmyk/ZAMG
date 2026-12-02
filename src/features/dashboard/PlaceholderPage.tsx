import { EmptyState } from '@/components/EmptyState'
import { Card, CardContent } from '@/components/ui/card'

export function PlaceholderPage({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <Card>
        <CardContent className="py-8">
          <EmptyState
            title="No records to show"
            description="This section is included in a later development phase. No farm data has been added."
          />
        </CardContent>
      </Card>
    </div>
  )
}
