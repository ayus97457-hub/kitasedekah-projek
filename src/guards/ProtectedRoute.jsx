import React, { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getAuthToken, getDefaultAdminRoute, normalizeRole } from '../services/api'

/**
 * ProtectedRoute — Guard berbasis Role-Based Access Control (RBAC).
 * - Wajib memiliki token aktif di sessionStorage dan tervalidasi oleh `/auth/me`.
 * - Re-validasi session saat mount, pageshow (bfcache), popstate, dan fokus tab.
 * - Jika belum login atau session tidak valid, redirect `replace: true` ke `/login`.
 */
export default function ProtectedRoute({
  allowedRoles = [],
  redirectTo = '/login',
  children,
}) {
  const { currentUser, verifyActiveSession } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [sessionValid, setSessionValid] = useState(
    () => Boolean(currentUser && getAuthToken())
  )

  useEffect(() => {
    let active = true

    const revalidate = async () => {
      if (!getAuthToken()) {
        if (!active) return
        setSessionValid(false)
        navigate(redirectTo, { replace: true, state: { from: location } })
        return
      }

      const ok = await verifyActiveSession()
      if (!active) return
      setSessionValid(ok)
      if (!ok) {
        navigate(redirectTo, { replace: true, state: { from: location } })
      }
    }

    revalidate()

    const handlePageShow = (event) => {
      // Saat bfcache aktif (tombol Back/Forward browser), sembunyikan UI dulu & verifikasi ulang
      if (event.persisted || !getAuthToken()) {
        setSessionValid(false)
        revalidate()
      } else if (document.visibilityState === 'visible') {
        revalidate()
      }
    }

    const handlePopState = () => {
      if (!getAuthToken()) {
        setSessionValid(false)
      }
      revalidate()
    }

    window.addEventListener('pageshow', handlePageShow)
    window.addEventListener('popstate', handlePopState)
    return () => {
      active = false
      window.removeEventListener('pageshow', handlePageShow)
      window.removeEventListener('popstate', handlePopState)
    }
  }, [location.pathname, redirectTo, navigate, verifyActiveSession])

  // Belum login, token hilang, atau sesi sudah dicabut → langsung redirect ke /login dengan replace: true
  if (!currentUser || !getAuthToken() || !sessionValid) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />
  }

  const userRole = normalizeRole(currentUser.role)
  const normalizedAllowed = allowedRoles.map((r) => normalizeRole(r))

  // Login tapi role tidak sesuai → redirect ke dashboard sendiri
  if (normalizedAllowed.length > 0 && !normalizedAllowed.includes(userRole)) {
    return <Navigate to={getDefaultAdminRoute(userRole)} replace />
  }

  return children
}
