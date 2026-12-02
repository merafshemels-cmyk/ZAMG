import { ArrowRight, BarChart3, ClipboardCheck, Sprout, type LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '@/context/AuthContext'
import { homePath } from '@/features/dashboard/navigation'
import { ROLES, roleDescriptions, roleLabels, type Role } from '@/lib/roles'

const iconByRole: Record<Role, LucideIcon> = {
  farmer: Sprout,
  manager: ClipboardCheck,
  owner: BarChart3,
}

export function RoleChooserPage() {
  const { switchRole } = useAuth()
  const navigate = useNavigate()

  function chooseRole(role: Role) {
    switchRole(role)
    navigate(homePath(role))
  }

  return (
    <div className="min-h-screen bg-[#f5f8f6]">
      <header className="flex h-[72px] items-center border-b border-border bg-white px-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <Sprout className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-bold tracking-tight text-foreground">ZAMG</p>
            <p className="text-xs text-muted-foreground">Poultry Farm</p>
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100dvh-72px)] w-full max-w-5xl flex-col justify-center px-5 py-12 sm:px-8">
        <div className="mb-8 max-w-xl">
          <p className="text-sm font-semibold text-emerald-700">Welcome to ZAMG</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Choose your workspace
          </h1>
          <p className="mt-3 text-muted-foreground">
            Select the role you want to use. You can switch roles later from the top bar.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {ROLES.map((role) => {
            const Icon = iconByRole[role]
            return (
              <button
                key={role}
                type="button"
                onClick={() => chooseRole(role)}
                className="group flex min-h-48 flex-col rounded-2xl border border-border bg-white p-5 text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-100">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="mt-5 text-lg font-semibold text-foreground">{roleLabels[role]}</span>
                <span className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{roleDescriptions[role]}</span>
                <span className="mt-5 flex items-center gap-2 text-sm font-semibold text-emerald-700">
                  Open workspace
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </button>
            )
          })}
        </div>
      </main>
    </div>
  )
}
