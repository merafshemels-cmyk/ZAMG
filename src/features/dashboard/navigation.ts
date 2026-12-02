import {
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  History,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'

import type { Role } from '@/lib/roles'

export type NavItem = {
  to: string
  label: string
  icon: LucideIcon
  description: string
}

export const navigationByRole: Record<Role, NavItem[]> = {
  farmer: [
    {
      to: '/app/farmer',
      label: 'Farm records',
      icon: ClipboardList,
      description: 'Add feed, vitamin and medicine, mortality, and weekly growth records for a shed and batch.',
    },
    {
      to: '/app/farmer/daily-entry',
      label: 'Daily entry',
      icon: ClipboardList,
      description: 'Create a new daily report, then submit it to the manager for review.',
    },
  ],
  manager: [
    {
      to: '/app/manager/review',
      label: 'Review Reports',
      icon: ClipboardCheck,
      description: 'Approve or reject farmer submissions, with a reason for rejections.',
    },
    {
      to: '/app/manager/records',
      label: 'Farm records',
      icon: ClipboardList,
      description: 'Correct daily and weekly records, including recent imported history.',
    },
    {
      to: '/app/manager/history',
      label: 'Decision History',
      icon: History,
      description: 'See previous review decisions and their audit trail.',
    },
  ],
  owner: [
    {
      to: '/app/owner/reports',
      label: "Today's report",
      icon: BarChart3,
      description: 'Approved data only — current totals, trends, and key figures for each shed.',
    },
    {
      to: '/app/owner/sheds',
      label: 'Sheds',
      icon: Warehouse,
      description: 'Compare each Chicken shed and its production batches at a glance.',
    },
    {
      to: '/app/owner/users',
      label: 'Users & Settings',
      icon: Users,
      description: 'Manage farm users and farm settings.',
    },
  ],
}

export function homePath(role: Role) {
  return navigationByRole[role][0].to
}
