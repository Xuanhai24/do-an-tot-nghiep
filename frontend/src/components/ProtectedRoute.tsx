import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'

import { getStoredUser } from '@/lib/api'

type ProtectedRouteProps = {
  children: ReactNode
  requireAdmin?: boolean
}

export default function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const user = getStoredUser()

  if (!user) {
    return <Navigate to="/auth" replace />
  }

  if (requireAdmin && user.role !== 'admin') {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
