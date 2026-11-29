import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * ProtectedRoute — membungkus route yang hanya boleh diakses admin yang sudah login.
 * Props:
 *   allowedRoles?: string[] — jika diisi, hanya role tersebut yang diizinkan masuk.
 *   redirectTo?  : string   — tujuan redirect jika tidak punya akses (default: /admin/login)
 */
export default function ProtectedRoute({
  children,
  allowedRoles = [],
  redirectTo = '/admin/login'
}) {
  const { currentUser } = useAuth()
  const location = useLocation()

  // Belum login → ke halaman login
  if (!currentUser) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />
  }

  // Login tapi role tidak sesuai → redirect ke dashboard sendiri
  if (allowedRoles.length > 0 && !allowedRoles.includes(currentUser.role)) {
    const fallback =
      currentUser.role === 'Admin Sedekah'
        ? '/admin/dashboard-keuangan'
        : '/admin/dashboard-konten'
    return <Navigate to={fallback} replace />
  }

  return children
}
