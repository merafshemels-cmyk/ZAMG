import { Navigate, Outlet } from 'react-router-dom'

import { useAuth } from '@/context/AuthContext'
import { homePath } from '@/features/dashboard/navigation'
import type { Role } from '@/lib/roles'

type ProtectedRouteProps = {
  role?: Role
}

export function ProtectedRoute({ role }: ProtectedRouteProps) {
  const { user } = useAuth()

  if (role && user.role !== role) {
    return <Navigate to={homePath(user.role)} replace />
  }

  return <Outlet />
}