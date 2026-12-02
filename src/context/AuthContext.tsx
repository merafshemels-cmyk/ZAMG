import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { isDemoMode } from '@/lib/supabase'
import { isRole, roleLabels, type Role } from '@/lib/roles'

const ROLE_KEY = 'zmg-selected-role'
const OPERATOR_KEY = 'zmg-operator-name'

export type AuthUser = {
  id: string
  name: string
  email: string | null
  role: Role
  isDemo: boolean
}

type AuthContextValue = {
  user: AuthUser
  loading: boolean
  demoMode: boolean
  operatorName: string
  switchRole: (role: Role) => void
  setOperatorName: (name: string) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function buildUser(role: Role, operatorName: string, demoMode: boolean): AuthUser {
  return {
    id: `local-${role}`,
    name: operatorName.trim() || roleLabels[role],
    email: null,
    role,
    isDemo: demoMode,
  }
}

function initialRole(): Role {
  const saved = sessionStorage.getItem(ROLE_KEY)
  return isRole(saved) ? saved : 'farmer'
}

function initialOperator(): string {
  return sessionStorage.getItem(OPERATOR_KEY) ?? ''
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const demoMode = isDemoMode
  const [role, setRole] = useState<Role>(initialRole)
  const [operatorName, setOperatorNameState] = useState<string>(initialOperator)

  const switchRole = useCallback((next: Role) => {
    sessionStorage.setItem(ROLE_KEY, next)
    setRole(next)
  }, [])

  const setOperatorName = useCallback((name: string) => {
    sessionStorage.setItem(OPERATOR_KEY, name)
    setOperatorNameState(name)
  }, [])

  const user = useMemo(
    () => buildUser(role, operatorName, demoMode),
    [role, operatorName, demoMode],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading: false,
      demoMode,
      operatorName,
      switchRole,
      setOperatorName,
    }),
    [user, demoMode, operatorName, switchRole, setOperatorName],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}