import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { AppLayout } from '@/components/layout/AppLayout'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { FarmDataProvider } from '@/context/FarmDataContext'
import { ProtectedRoute } from '@/features/auth/ProtectedRoute'
import { PlaceholderPage } from '@/features/dashboard/PlaceholderPage'
import { DailyEntryPage } from '@/features/farmer/DailyEntryPage'
import { FarmerRecordsPage } from '@/features/farmer/FarmerRecordsPage'
import {
  homePath,
  navigationByRole,
} from '@/features/dashboard/navigation'
import { WelcomePage } from '@/features/intro/WelcomePage'
import { DecisionHistoryPage } from '@/features/manager/DecisionHistoryPage'
import { ManageRecordsPage } from '@/features/manager/ManageRecordsPage'
import { ReviewReportsPage } from '@/features/manager/ReviewReportsPage'
import { OwnerReportsPage } from '@/features/owner/OwnerReportsPage'
import { ShedsPage } from '@/features/owner/ShedsPage'
import type { Role } from '@/lib/roles'

function AppIndex() {
  const { user } = useAuth()
  return <Navigate to={homePath(user.role)} replace />
}

function RolePlaceholder({ role, path }: { role: Role; path: string }) {
  const item = navigationByRole[role].find((navItem) => navItem.to === path)
  if (!item) return null
  return (
    <PlaceholderPage title={item.label} description={item.description} />
  )
}

export default function App() {
  const [welcomeSeen, setWelcomeSeen] = useState(
    () => sessionStorage.getItem('zmg-welcome-seen') === '1',
  )

  if (!welcomeSeen) {
    return (
      <WelcomePage
        onContinue={() => {
          sessionStorage.setItem('zmg-welcome-seen', '1')
          setWelcomeSeen(true)
        }}
      />
    )
  }

  return (
    <BrowserRouter>
      <AuthProvider>
        <FarmDataProvider>
          <Routes>
            <Route path="/" element={<AppIndex />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/app" element={<AppLayout />}>
                <Route index element={<AppIndex />} />

                <Route element={<ProtectedRoute role="farmer" />}>
                  <Route path="farmer" element={<FarmerRecordsPage />} />
                  <Route path="farmer/daily-entry" element={<DailyEntryPage />} />
                </Route>

                <Route element={<ProtectedRoute role="manager" />}>
                  <Route path="manager/review" element={<ReviewReportsPage />} />
                  <Route path="manager/records" element={<ManageRecordsPage />} />
                  <Route path="manager/history" element={<DecisionHistoryPage />} />
                </Route>

                <Route element={<ProtectedRoute role="owner" />}>
                  <Route path="owner/sheds" element={<ShedsPage />} />
                  <Route path="owner/reports" element={<OwnerReportsPage />} />
                  <Route
                    path="owner/users"
                    element={
                      <RolePlaceholder role="owner" path="/app/owner/users" />
                    }
                  />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/app" replace />} />
          </Routes>
        </FarmDataProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
