import { DataSourceBanner, PageHeader, StatusBadge } from '@/components/farm-ui'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/context/AuthContext'
import { useFarmData } from '@/context/FarmDataContext'
import { ethioDate } from '@/lib/ethiopianCalendar'
import { batchName, shedName } from '@/lib/farmSelectors'

export function FarmerReportsPage() {
  const { user } = useAuth()
  const { reports, sheds, batches, submitReport } = useFarmData()
  const myReports = reports.filter((report) => report.farmerName === user?.name)

  return (
    <div className="space-y-6">
      <PageHeader
        title="My reports"
        description="Track your daily submissions and their review status."
      />
      <DataSourceBanner />

      <Card>
        <CardHeader>
          <CardTitle>Submitted and draft reports</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Shed / batch</TableHead>
                <TableHead>Population</TableHead>
                <TableHead>Feed (kg)</TableHead>
                <TableHead>Mortality</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Review note</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {myReports.map((report) => (
                <TableRow key={report.id}>
                  <TableCell className="whitespace-nowrap">{ethioDate(report.date)}</TableCell>
                  <TableCell>
                    {shedName(report.shedId, sheds)} ·{' '}
                    {batchName(report.batchId, batches)}
                  </TableCell>
                  <TableCell>{report.chicken.closingCount}</TableCell>
                  <TableCell>{report.feed.consumedKg}</TableCell>
                  <TableCell>{report.chicken.mortality}</TableCell>
                  <TableCell><StatusBadge status={report.status} /></TableCell>
                  <TableCell className="max-w-xs text-muted-foreground">
                    {report.rejectionReason ?? '—'}
                  </TableCell>
                  <TableCell>
                    {report.status === 'draft' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void submitReport(report.id)}
                      >
                        Submit
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
