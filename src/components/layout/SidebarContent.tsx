import { NavLink } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { useAuth, type AuthUser } from '@/context/AuthContext'
import { useFarmData } from '@/context/FarmDataContext'
import { navigationByRole } from '@/features/dashboard/navigation'
import { reportsByStatus, weeklyReportsByStatus } from '@/lib/farmSelectors'
import { dataSource } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { roleLabels } from '@/lib/roles'
import { Sprout } from 'lucide-react'

type SidebarContentProps = {
  user: AuthUser
  onNavigate?: () => void
}

export function SidebarContent({ user, onNavigate }: SidebarContentProps) {
  const { demoMode, operatorName, setOperatorName } = useAuth()
  const { reports, weeklyReports } = useFarmData()
  const items = navigationByRole[user.role]
  const pendingCount =
    user.role === 'manager'
      ? reportsByStatus(reports, 'pending').length +
        weeklyReportsByStatus(weeklyReports, 'pending').length
      : 0

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-[72px] shrink-0 items-center gap-2 border-b border-sidebar-border px-4">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Sprout className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-base font-semibold leading-tight">ZAMG</p>
          <p className="text-[11px] text-muted-foreground">Poultry Farm</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Menu
        </p>
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === `/app/${user.role}`}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group relative flex h-12 items-center gap-3 overflow-hidden rounded-lg px-3 text-sm font-medium transition-all duration-200',
                isActive
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
                  : 'text-sidebar-foreground/80 hover:translate-x-0.5 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary transition-all duration-200',
                    isActive
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-40',
                  )}
                />
                <Icon
                  className={cn(
                    'size-4 shrink-0 transition-transform duration-200 group-hover:scale-110',
                    isActive && 'text-primary',
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
                {to === '/app/manager/review' && pendingCount > 0 ? (
                  <Badge
                    variant="destructive"
                    className="ml-auto shrink-0 px-1.5 py-0 text-[10px]"
                    aria-label={`${pendingCount} pending approvals`}
                    data-testid="pending-approval-badge"
                  >
                    {pendingCount}
                  </Badge>
                ) : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3 border-t border-sidebar-border p-3">
        {demoMode ? (
          <p className="rounded-md bg-accent px-2.5 py-2 text-xs font-medium leading-snug text-accent-foreground">
            Demo mode — illustrative data
          </p>
        ) : null}
        {dataSource === 'excel' ? (
          <p className="rounded-md bg-accent px-2.5 py-2 text-xs font-medium leading-snug text-accent-foreground">
            Workbook mode — corrections are saved in this browser
          </p>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="operator-name" className="text-xs font-medium">
            Operator name
          </label>
          <Input
            id="operator-name"
            value={operatorName}
            placeholder={roleLabels[user.role]}
            onChange={(event) => setOperatorName(event.target.value)}
            className="h-9"
          />
          <p className="text-[11px] text-muted-foreground">
            Recorded on entries and review decisions.
          </p>
        </div>

      </div>
    </div>
  )
}
