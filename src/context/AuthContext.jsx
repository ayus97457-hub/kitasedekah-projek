import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import {
  authApi,
  clearAuthSession,
  getAuthChannelName,
  getAuthToken,
  getLogoutBroadcastKey,
  getStoredUser,
  normalizeRole,
  setAuthSession,
} from '../services/api'

const AuthContext = createContext(null)

function withNormalizedRole(user) {
  if (!user) return null
  return { ...user, role: normalizeRole(user.role) }
}

/**
 * AuthProvider — Sumber kebenaran state autentikasi seluruh aplikasi KitaSedekah.
 * Menggunakan token per-tab di sessionStorage + verifikasi session server (/auth/me),
 * tidak pernah login ulang otomatis hanya dari cookie bila tab belum memiliki token.
 */
export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => {
    const token = getAuthToken()
    const stored = getStoredUser()
    return token && stored ? withNormalizedRole(stored) : null
  })
  const [isCheckingSession, setIsCheckingSession] = useState(() => Boolean(getAuthToken()))
  const isLoggingOutRef = useRef(false)

  // Sinkronkan ulang profil user dengan backend; tolak bila tab tidak punya token
  const verifyActiveSession = useCallback(async () => {
    const token = getAuthToken()
    if (!token || isLoggingOutRef.current) {
      clearAuthSession()
      setCurrentUser(null)
      setIsCheckingSession(false)
      return false
    }

    setIsCheckingSession(true)
    try {
      const res = await authApi.me()
      if (res?.data && getAuthToken()) {
        const normalized = withNormalizedRole(res.data)
        setAuthSession(token, normalized)
        setCurrentUser(normalized)
        return true
      }
      clearAuthSession()
      setCurrentUser(null)
      return false
    } catch {
      clearAuthSession()
      setCurrentUser(null)
      return false
    } finally {
      setIsCheckingSession(false)
    }
  }, [])

  useEffect(() => {
    // Hapus sisa token lama di localStorage dari versi sebelumnya
    localStorage.removeItem('kitasedekah_jwt_token')
    localStorage.removeItem('kitasedekah_auth_user')

    if (getAuthToken()) {
      verifyActiveSession()
    } else {
      setIsCheckingSession(false)
    }
  }, [verifyActiveSession])

  useEffect(() => {
    const forceClearLocal = () => {
      clearAuthSession()
      setCurrentUser(null)
      setIsCheckingSession(false)
    }

    const handleUnauthorized = () => {
      forceClearLocal()
    }

    const handlePageShow = (event) => {
      // Saat halaman dipulihkan dari bfcache (tombol Back/Forward browser), wajib cek token & server
      if (event.persisted || !getAuthToken()) {
        if (!getAuthToken()) {
          forceClearLocal()
        } else {
          verifyActiveSession()
        }
      }
    }

    const handlePopState = () => {
      if (!getAuthToken()) {
        forceClearLocal()
      } else {
        verifyActiveSession()
      }
    }

    const handleStorage = (event) => {
      if (event.key === getLogoutBroadcastKey()) {
        forceClearLocal()
      }
    }

    let channel = null
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(getAuthChannelName())
        channel.onmessage = (msg) => {
          if (msg?.data?.type === 'LOGOUT') {
            forceClearLocal()
          }
        }
      } catch {
        channel = null
      }
    }

    window.addEventListener('kitasedekah:unauthorized', handleUnauthorized)
    window.addEventListener('pageshow', handlePageShow)
    window.addEventListener('popstate', handlePopState)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener('kitasedekah:unauthorized', handleUnauthorized)
      window.removeEventListener('pageshow', handlePageShow)
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('storage', handleStorage)
      if (channel) channel.close()
    }
  }, [verifyActiveSession])

  /**
   * Login via Backend API (`/api/v1/auth/login`)
   * Mengembalikan `{ ok: true, user }` atau `{ ok: false, message }`
   */
  const login = async (email, password) => {
    try {
      const res = await authApi.login(email, password)
      const { token, user } = res.data || {}
      const normalizedUser = withNormalizedRole(user)
      if (token && normalizedUser) {
        isLoggingOutRef.current = false
        setAuthSession(token, normalizedUser)
        setCurrentUser(normalizedUser)
        return { ok: true, user: normalizedUser }
      }
      return { ok: false, message: 'Respons login server tidak lengkap.' }
    } catch (err) {
      return {
        ok: false,
        message: err.message || 'Email atau kata sandi tidak sesuai.',
      }
    }
  }

  /** Logout & cabut session di server + bersihkan penyimpanan lokal + kabari tab lain */
  const logout = useCallback(async ({ broadcast = true } = {}) => {
    isLoggingOutRef.current = true
    const token = getAuthToken()
    try {
      if (token) {
        await authApi.logout()
      }
    } catch {
      // Abaikan kegagalan jaringan saat logout agar sesi lokal tetap dibersihkan
    } finally {
      clearAuthSession({ broadcast })
      setCurrentUser(null)
      setIsCheckingSession(false)
      isLoggingOutRef.current = false
    }
  }, [])

  /** Helper: cek apakah role user sesuai (case/format-insensitive) */
  const hasRole = (role) =>
    Boolean(currentUser && normalizeRole(currentUser.role) === normalizeRole(role))

  const value = {
    currentUser,
    isCheckingSession,
    verifyActiveSession,
    login,
    logout,
    hasRole,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus digunakan di dalam <AuthProvider>')
  return ctx
}
