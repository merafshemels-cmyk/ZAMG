import { AlertCircle, BarChart3, Bell, Check, ChevronDown, ClipboardCheck, Loader2, Menu, Sprout } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { BatchCountdownCard } from '@/components/farm-ui'
import { SidebarContent } from '@/components/layout/SidebarContent'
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
  const [roleMenuOpen, setRoleMenuOpen] = useState(false)
  const roleMenuRef = useRef<HTMLDivElement>(null)
  const isOwnerDashboard = user.role === 'owner' && location.pathname === '/app/owner/reports'
  const isManagerReview = user.role === 'manager' && location.pathname === '/app/manager/review'

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }, [location.pathname])

  useEffect(() => {
    if (!roleMenuOpen) return
    function closeOnOutsideClick(event: PointerEvent) {
      if (!roleMenuRef.current?.contains(event.target as Node)) setRoleMenuOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setRoleMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [roleMenuOpen])

  const pendingCount =
    user.role === 'manager'
      ? reportsByStatus(reports, 'pending').length +
        weeklyReportsByStatus(weeklyReports, 'pending').length
      : 0

  function handleRoleChange(value: string) {
    const role = value as Role
    switchRole(role)
    navigate(homePath(role))
    setRoleMenuOpen(false)
  }

  return (
    <div className="app-shell min-h-screen bg-muted/30">
      <aside className="app-sidebar z-30 hidden border-r border-sidebar-border bg-sidebar lg:block">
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

      <header className="app-header sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/80 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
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
            {isOwnerDashboard ? (
              <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
                Today&apos;s Report
              </h1>
            ) : isManagerReview ? (
              <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
                Review reports
              </h1>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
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
            <BatchCountdownCard className="owner-countdown" />
            <div ref={roleMenuRef} className="relative">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground sm:hidden">View as</span>
              <div className="flex items-center gap-2">
                <span className="hidden text-xs font-medium text-muted-foreground sm:inline">View as</span>
                <button
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={roleMenuOpen}
                  aria-controls="role-switch-menu"
                  onClick={() => setRoleMenuOpen((open) => !open)}
                  className="flex h-10 w-[108px] items-center justify-between gap-2 rounded-xl border border-emerald-700 bg-emerald-700 px-2.5 text-sm font-semibold text-white shadow-sm transition hover:border-emerald-800 hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 sm:w-36 sm:gap-3 sm:px-3"
                >
                  <span className="flex items-center gap-2">
                    {user.role === 'farmer' ? <Sprout className="size-4 text-emerald-100" aria-hidden="true" /> : null}
                    {user.role === 'manager' ? <ClipboardCheck className="size-4 text-emerald-100" aria-hidden="true" /> : null}
                    {user.role === 'owner' ? <BarChart3 className="size-4 text-emerald-100" aria-hidden="true" /> : null}
                    {roleLabels[user.role]}
                  </span>
                  <ChevronDown className={`size-4 text-emerald-100 transition-transform ${roleMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              </div>
              {roleMenuOpen ? (
                <div
                  id="role-switch-menu"
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-2xl border border-border bg-white p-1.5 shadow-xl"
                  role="group"
                  aria-label="Choose workspace"
                >
                  <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Switch workspace</p>
                  {ROLES.map((role) => {
                    const Icon = role === 'farmer' ? Sprout : role === 'manager' ? ClipboardCheck : BarChart3
                    const description = role === 'farmer'
                      ? 'Daily farm entries'
                      : role === 'manager'
                        ? 'Review and approve reports'
                        : 'Farm overview and reports'
                    const selected = user.role === role
                    return (
                      <button
                        key={role}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleRoleChange(role)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${selected ? 'bg-emerald-50 text-emerald-950' : 'text-foreground hover:bg-muted'}`}
                      >
                        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${selected ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground'}`}>
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{roleLabels[role]}</span>
                          <span className="block truncate text-xs text-muted-foreground">{description}</span>
                        </span>
                        {selected ? <Check className="size-4 text-emerald-700" aria-hidden="true" /> : null}
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </div>
          </div>
      </header>

        <main className="app-main mx-auto w-full max-w-[1600px] min-w-0 px-4 py-6 sm:px-6 sm:py-8">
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
  )
}
