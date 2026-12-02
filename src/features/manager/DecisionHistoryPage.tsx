import { DataSourceBanner, PageHeader, ProvenanceBadge } from '@/components/farm-ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useFarmData } from '@/context/FarmDataContext'
import { batchName, shedName } from '@/lib/farmSelectors'

export function DecisionHistoryPage() {
  const { auditTrail, reports, sheds, batches } = useFarmData()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Decision history"
        description="Approval and rejection audit records. Record corrections are made from Farm records."
      />
      <DataSourceBanner />

      <Card>
        <CardHeader>
          <CardTitle>Review audit trail</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reviewed at</TableHead>
                <TableHead>Shed / batch</TableHead>
                <TableHead>Decision</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Reviewer</TableHead>
                <TableHead>Source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditTrail.map((entry) => {
                const report = reports.find((item) => item.id === entry.reportId)
                return (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap">{entry.reviewedAt}</TableCell>
                    <TableCell>
                      {report
                        ? `${shedName(report.shedId, sheds)} · ${batchName(report.batchId, batches)}`
                        : 'Record unavailable'}
                    </TableCell>
                    <TableCell className="capitalize">{entry.decision}</TableCell>
                    <TableCell className="max-w-sm text-muted-foreground">
                      {entry.reason ?? '—'}
                    </TableCell>
                    <TableCell>
                      {entry.reviewerName ?? entry.reviewerRole}
                    </TableCell>
                    <TableCell><ProvenanceBadge provenance={entry.provenance} /></TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
