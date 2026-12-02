import { Pencil } from 'lucide-react'

import { Button } from '@/components/ui/button'

type RecordRowActionsProps = {
  editLabel: string
  onEdit: () => void
  locked?: boolean
}

/** Edit controls shared by farmer and manager record tables. */
export function RecordRowActions({
  editLabel,
  onEdit,
  locked,
}: RecordRowActionsProps) {
  if (locked) {
    return (
      <span className="text-xs text-muted-foreground" title="Older imported history is read-only">
        Locked
      </span>
    )
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={editLabel}
        title="Edit this record"
        onClick={onEdit}
      >
        <Pencil aria-hidden="true" />
      </Button>
    </div>
  )
}
