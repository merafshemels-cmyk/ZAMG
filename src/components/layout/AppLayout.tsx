import { AlertCircle, Bell, Loader2, Menu } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { SidebarContent } from '@/components/layout/SidebarContent'
import { Select } from '@/components/ui/select'
import { useAuth } from '@/context/AuthContext'
import { useFarmData } from '@/context/FarmDataContext'
import { homePath } from '@/features/dashboard/navigation'
import { reportsByStatus, weeklyReportsByStatus } from '@/lib/farmSelectors'
import { ROLES, roleLabels, type Role } from '@/lib/roles'

export function AppLayout() {
  const { user, switchRole } = useAuth()
  const { reports, weeklyReports, loading, error, refresh } = useFarmData()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }, [location.pathname])

  const pendingCount =
    user.role === 'manager'
      ? reportsByStatus(reports, 'pending').length +
        weeklyReportsByStatus(weeklyReports, 'pending').length
      : 0

  function handleRoleChange(value: string) {
    const role = value as Role
    switchRole(role)
    navigate(homePath(role))
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarContent user={user} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px] border-r border-sidebar-border p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Menu for your role
          </SheetDescription>
          <SidebarContent user={user} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu aria-hidden="true" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {user.role === 'manager' && pendingCount > 0 ? (
              <Link
                to="/app/manager/review"
                data-testid="pending-approval-notification"
                aria-label={`${pendingCount} farmer submission${pendingCount === 1 ? '' : 's'} awaiting approval`}
                className="relative flex size-9 items-center justify-center rounded-md border border-destructive/30 bg-destructive/5 text-destructive transition-colors hover:bg-destructive/10"
              >
                <Bell className="size-4" aria-hidden="true" />
                <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
                  {pendingCount}
                </span>
              </Link>
            ) : null}
            <label htmlFor="role-switch" className="hidden text-xs font-medium text-muted-foreground sm:inline">
              View as
            </label>
            <Select
              id="role-switch"
              aria-label="Switch role"
              value={user.role}
              onChange={(event) => handleRoleChange(event.target.value)}
              className="h-9 w-32 cursor-pointer font-medium"
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </Select>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          {loading ? (
            <div
              className="mb-4 flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-primary"
              role="status"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Loading farm records…
            </div>
          ) : null}
          {error ? (
            <div
              className="mb-4 flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between"
              role="alert"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void refresh()}
              >
                Retry
              </Button>
            </div>
          ) : null}
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
